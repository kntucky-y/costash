import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";
import { deviceKey, KEY_COOKIE } from "@/lib/lock";
import {
  clearEverything,
  clients,
  localStack,
  startYearOnDay,
  testPassphrase,
} from "../local-stack";

export { expect };

const rules = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

export async function expectAccessible(page: Page, name: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(rules).analyze();
  expect(violations, name).toEqual([]);
}

export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

interface Fixtures {
  /** Empties the shared database before each test. */
  clean: undefined;
  /** Makes this browser one that already entered the passphrase. */
  unlocked: undefined;
  /** Starts the year so that today is `day`, with the first `drawn` days drawn and saved. */
  yearOnDay: (day: number, drawn?: number, totalDays?: number) => Promise<string>;
}

const stack = localStack();
export const { server } = clients(stack);

export const deviceCookie = {
  name: KEY_COOKIE,
  value: deviceKey(testPassphrase, stack.secretKey),
};

export const test = base.extend<Fixtures>({
  clean: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright needs the braces.
    async ({}, use) => {
      await clearEverything(server);
      await use(undefined);
    },
    { auto: true },
  ],
  unlocked: async ({ context, baseURL }, use) => {
    await context.addCookies([{ ...deviceCookie, url: baseURL ?? "" }]);
    await use(undefined);
  },
  // Unlocks too, since a year is no use without it.
  yearOnDay: async ({ unlocked: _ }, use) => {
    await use(async (day, drawn = 0, totalDays = 365) => {
      const id = await startYearOnDay(server, day, totalDays);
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
