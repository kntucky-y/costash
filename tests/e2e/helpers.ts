import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";
import type { Sql } from "postgres";
import { deviceKey, KEY_COOKIE } from "@/lib/lock";
import { clearDatabase, connect, databaseUrl, startYearOnDay, testPassphrase } from "../database";

export { expect };

const rules = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

export async function expectAccessible(page: Page, name: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(rules).analyze();
  expect(violations, name).toEqual([]);
}

export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

interface Fixtures {
  /** This size's own database, emptied before each test. */
  sql: Sql;
  /** The cookie of a device that already entered the passphrase. */
  deviceCookie: { name: string; value: string; url: string };
  /** Makes this browser one of those devices. */
  unlocked: undefined;
  /** Starts the year so that today is `day`, with the first `drawn` days drawn and saved. The first
   * `size` days draw from 1 to `size`. */
  yearOnDay: (day: number, drawn?: number, size?: number) => Promise<string>;
}

export const test = base.extend<Fixtures>({
  sql: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright needs the braces.
    async ({}, use, { project }) => {
      const sql = connect(`test_${project.name}`);
      await clearDatabase(sql);
      await use(sql);
      await sql.end();
    },
    { auto: true },
  ],
  deviceCookie: async ({ baseURL }, use, { project }) => {
    const value = deviceKey(testPassphrase, databaseUrl(`test_${project.name}`));
    await use({ name: KEY_COOKIE, value, url: baseURL ?? "" });
  },
  unlocked: async ({ context, deviceCookie }, use) => {
    await context.addCookies([deviceCookie]);
    await use(undefined);
  },
  // Unlocks too, since a year is no use without it.
  yearOnDay: async ({ sql, unlocked: _ }, use) => {
    await use(async (day, drawn = 0, size = 365) => {
      const id = await startYearOnDay(sql, day, 365, size);
      await sql`
        insert into draws (year_id, day, number, saved_at)
        select ${id}, n, n, now() from generate_series(1, ${drawn}::int) as n
      `;
      return id;
    });
  },
});
