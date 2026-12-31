import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { clients, createPerson, localStack, startYearOnDay } from "../local-stack";

export { expect };

const rules = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

export async function expectAccessible(page: Page, name: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(rules).analyze();
  expect(violations, name).toEqual([]);
}

export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

type Person = Awaited<ReturnType<typeof createPerson>>;

interface Fixtures {
  /** A new person whose session is already in the browser, since Google can't be automated. */
  person: Person;
  /** Starts their year so that today is `day`, with the first `drawn` days drawn and saved. */
  yearOnDay: (day: number, drawn?: number, totalDays?: number) => Promise<string>;
}

const stack = localStack();
const { server, visitor } = clients(stack);

export const test = base.extend<Fixtures>({
  person: async ({ context, baseURL }, use) => {
    const person = await createPerson({ server, visitor });
    const jar = new Map<string, string>();
    const client = createServerClient(stack.url, stack.publishableKey, {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: (changes) => {
          for (const { name, value } of changes) jar.set(name, value);
        },
      },
    });
    const { error } = await client.auth.setSession(person.session);
    if (error) throw error;
    await context.addCookies(
      [...jar].map(([name, value]) => ({ name, value, url: baseURL ?? "" })),
    );
    await use(person);
    await server.auth.admin.deleteUser(person.id);
  },
  yearOnDay: async ({ person }, use) => {
    await use(async (day, drawn = 0, totalDays = 365) => {
      const id = await startYearOnDay(server, person.client, day, totalDays);
      const rows = Array.from({ length: drawn }, (_, index) => ({
        year_id: id,
        day: index + 1,
        number: index + 1,
        saved_at: new Date().toISOString(),
      }));
      if (drawn > 0) {
        const { error } = await server.from("draws").insert(rows);
        if (error) throw error;
      }
      return id;
    });
  },
});
