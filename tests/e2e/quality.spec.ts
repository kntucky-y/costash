import { button, expect, expectAccessible, test } from "./helpers";

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme, contextOptions: { reducedMotion: "reduce" } });

    test("open pages are accessible", async ({ page }) => {
      for (const path of ["/", "/nothing-here"]) {
        await page.goto(path);
        await expectAccessible(page, path);
      }
    });

    test("a wrong passphrase is explained accessibly", async ({ page }) => {
      await page.goto("/");
      await page.getByLabel("Passphrase").fill("wrong");
      await button(page, "Open our coin").click();
      await expect(page.getByRole("alert")).toBeVisible();
      await expectAccessible(page, "wrong passphrase");
    });

    test("locked pages are accessible", async ({ page, yearOnDay, sql }) => {
      await page.goto("/start");
      await expectAccessible(page, "/start");
      await yearOnDay(12, 10);
      await page.goto("/today");
      await expectAccessible(page, "ready");
      await button(page, "Draw for day 11").click();
      await expect(button(page, "We saved it")).toBeFocused();
      await expectAccessible(page, "drawn");
      await page.goto("/history");
      await expectAccessible(page, "/history");
      await page.goto("/history?day=12");
      await expectAccessible(page, "a day without a number");
      await sql`delete from years`;
      await yearOnDay(32, 31, 31);
      await page.goto("/today");
      await expectAccessible(page, "picking");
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
  await yearOnDay(400, 365);
  for (const path of ["/start", "/today", "/history", "/menu"]) {
    await page.goto(path);
    for (const width of [320, 375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      // <main> hides what sticks out, so it's measured too.
      const extra = await page.evaluate(() =>
        Math.max(
          document.documentElement.scrollWidth,
          document.querySelector("main")?.scrollWidth ?? 0,
        ),
      );
      expect(extra, `${path} at ${width}`).toBeLessThanOrEqual(width);
    }
  }
});
