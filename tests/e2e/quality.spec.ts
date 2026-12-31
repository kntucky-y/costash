import { button, expect, expectAccessible, test } from "./helpers";

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme, contextOptions: { reducedMotion: "reduce" } });

    test("signed-out pages are accessible", async ({ page }) => {
      for (const path of ["/", "/?problem=google", "/privacy", "/nothing-here"]) {
        await page.goto(path);
        await expectAccessible(page, path);
      }
    });

    test("member pages are accessible", async ({ page, yearOnDay, person }) => {
      expect(person.id).toBeTruthy();
      await page.goto("/start");
      await expectAccessible(page, "/start");
      await yearOnDay(12, 10);
      await page.goto("/today");
      await expectAccessible(page, "ready");
      await button(page, "Draw for day 11").click();
      await expect(button(page, "I saved it")).toBeFocused();
      await expectAccessible(page, "drawn");
      await page.goto("/history");
      await expectAccessible(page, "/history");
      await page.goto("/menu");
      for (const summary of await page.locator("summary").all()) await summary.click();
      await expectAccessible(page, "/menu");
    });
  });
}

test("remembers the chosen theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await button(page, "Dark theme").click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("nothing scrolls sideways", async ({ page, yearOnDay }) => {
  await yearOnDay(40, 38);
  for (const path of ["/today", "/history", "/menu", "/privacy"]) {
    await page.goto(path);
    for (const width of [320, 375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const extra = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(extra, `${path} at ${width}`).toBeLessThanOrEqual(width);
    }
  }
});
