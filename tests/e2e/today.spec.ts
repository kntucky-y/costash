import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const rules = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const button = (page: Page, name: string) => page.getByRole("button", { name });

test("draws, saves, undoes and catches up to today", async ({ page }) => {
  await page.goto("/today");
  await expect(page.locator('[data-state="drawn"]')).toHaveCount(2);

  await button(page, "Draw for day 47").click();
  await expect(button(page, "I saved it")).toBeFocused();
  await expect(page.locator('[data-state="drawn"]')).toHaveCount(3);
  const total = page.locator("[data-total]");
  const before = await total.textContent();

  await button(page, "I saved it").click();
  await expect(page.locator('[data-state="drawn"]')).toHaveCount(2);
  await expect(total).not.toHaveText(before ?? "");
  await button(page, "Mark as not saved").click();
  await expect(total).toHaveText(before ?? "");

  // An unsaved number doesn't block the next draw.
  await button(page, "Draw today's number").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Day 48 of 365");
  await expect(page.locator('[data-state="drawn"]')).toHaveCount(4);
  await button(page, "I saved it").click();
  await expect(page.getByText("Come back tomorrow for day 49.").first()).toBeVisible();
  await expect(page.locator("[data-draw]")).toBeHidden();
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme, contextOptions: { reducedMotion: "reduce" } });

    test("has no accessibility problems before and after a draw", async ({ page }) => {
      await page.goto("/today");
      for (const step of ["ready", "drawn"]) {
        if (step === "drawn") await button(page, "Draw for day 47").click();
        const { violations } = await new AxeBuilder({ page }).withTags(rules).analyze();
        expect(violations, step).toEqual([]);
      }
    });
  });
}

test("remembers the chosen theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/today");
  await button(page, "Dark theme").click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("nothing scrolls sideways", async ({ page }) => {
  await page.goto("/today");
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(extra, `at ${width}`).toBeLessThanOrEqual(width);
  }
});
