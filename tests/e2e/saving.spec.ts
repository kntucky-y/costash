import { testPassphrase } from "../database";
import { button, expect, test } from "./helpers";

test("starts a year with the full total shown first", async ({ page, unlocked: _ }) => {
  await page.goto("/today");
  await expect(page).toHaveURL("/start");
  await page.getByLabel("Currency").selectOption("USD");
  await page.getByLabel("Whole year").check();
  await expect(page.locator("[data-goal]")).toHaveText(/^\$13[34],\d{3}$/);
  await button(page, "Start our year").click();
  await expect(page).toHaveURL("/today");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Day 1 of 36[56]$/);
});

test("starts on January 1, saving each number once", async ({ page, unlocked: _ }) => {
  await page.goto("/start");
  const goal = page.locator("[data-goal]");
  await page.getByLabel("Whole year").check();
  await expect(goal).toHaveText(/13[34],\d{3}$/);
  await page.getByLabel("One for both").check();
  await expect(goal).toHaveText(/6[67],\d{3}$/);
  await page.getByLabel("January 1").check();
  await expect(page.locator("[data-dates]")).toHaveText(/from January 1, \d{4} to December 31/);
  await button(page, "Start our year").click();
  await expect(page.getByText(/saved of .6[67],\d{3}/)).toBeVisible();
  // It's already day 1 when this runs on January 1.
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText(/^(Your year starts January 1, \d{4}|Day 1 of 36[56])$/);
});

test("won't draw before the year starts", async ({ page, yearOnDay }) => {
  await yearOnDay(0);
  await page.goto("/today");
  await expect(page.getByText("Come back then to draw your first number.")).toBeVisible();
  await expect(page.locator("[data-draw]")).toBeHidden();
});

test("draws, keeps the number after a refresh, saves and undoes", async ({ page, yearOnDay }) => {
  await yearOnDay(5, 3);
  await page.goto("/today");
  const amount = page.locator("[data-amount]");
  const total = page.locator("[data-total]");
  await expect(total).toHaveText("₱12");
  await expect(page.locator("[data-recent-row]")).toHaveText([/₱6/, /₱4/, /₱2/]);

  await button(page, "Draw for day 4").click();
  await expect(button(page, "We saved it")).toBeFocused();
  const drawn = (await amount.textContent()) ?? "";
  await page.reload();
  await expect(amount).toHaveText(drawn);

  await button(page, "We saved it").click();
  await expect(total).not.toHaveText("₱12");
  await button(page, "Mark as not saved").click();
  await expect(total).toHaveText("₱12");

  // An unsaved number doesn't block the next draw.
  await button(page, "Draw today's number").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Day 5 of 365");
  await button(page, "We saved it").click();
  await expect(page.getByText("Come back tomorrow for day 6.").first()).toBeVisible();
  await expect(page.locator("[data-draw]")).toBeHidden();
});

test("shows past savings and saves an older number", async ({ page, yearOnDay }) => {
  await yearOnDay(5, 3);
  await page.goto("/today");
  await button(page, "Draw for day 4").click();
  await button(page, "Draw today's number").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Day 5 of 365");

  await page.getByRole("link", { name: "See all" }).click();
  await expect(page.getByText("3 of 365 numbers saved.")).toBeVisible();

  // Goes to the oldest one, which can be in the month before.
  await page.getByRole("link", { name: "Find 2 not saved yet" }).click();
  await expect(page).toHaveURL("/history?day=4");
  const picked = page.locator("[data-pick][aria-pressed=true]");
  await expect(picked).toHaveAccessibleName(/not saved$/);
  await button(page, "We saved it").click();
  await expect(page.getByText("4 of 365 numbers saved.")).toBeVisible();
  await expect(picked).toHaveAccessibleName(/, saved$/);
  await button(page, "Mark as not saved").click();
  await expect(page.getByText("3 of 365 numbers saved.")).toBeVisible();
});

test("moves between months and opens a day", async ({ page, yearOnDay }) => {
  await yearOnDay(70, 65);
  await page.goto("/history");
  const month = page.getByRole("heading", { level: 2 }).first();
  const latest = (await month.textContent()) ?? "";
  await page.getByRole("link", { name: "Previous month" }).click();
  await expect(month).not.toHaveText(latest);
  const day = page.locator("[data-pick]").first();
  await day.click();
  await expect(day).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-detail]:visible")).toHaveCount(1);
  await page.reload();
  await expect(day).toHaveAttribute("aria-pressed", "true");
  await page.goto("/history?day=70");
  await expect(page.getByRole("link", { name: "Next month" })).toBeDisabled();
  await expect(page.getByText("No number drawn for this day yet.")).toBeVisible();
});

test("draws one month, then picks the rest of the year", async ({ page, yearOnDay }) => {
  await yearOnDay(32, 30, 31);
  await page.goto("/today");
  await expect(page.locator("[data-coin] circle")).toHaveCount(31);
  await button(page, "Draw for day 31").click();
  await expect(page.locator("[data-amount]")).toHaveText("₱31");
  await button(page, "We saved it").click();
  await expect(page.locator("[data-total]")).toHaveText("₱992");
  await expect(page.locator("[data-draw]")).toBeHidden();

  // The choices are there before and after saving, and survive a refresh.
  await page.reload();
  await expect(page.getByText("Pick which numbers to draw next.")).toBeVisible();
  await expect(button(page, /^1 to (28|29|30|31) /)).toBeVisible();
  await button(page, /^1 to 334 /).click();
  await expect(page).toHaveURL("/today");
  await expect(page.locator("[data-coin] circle")).toHaveCount(334);
  await button(page, "Draw today's number").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Day 32 of 365");
  await expect(button(page, "We saved it")).toBeVisible();
});

test("moves to the next coin while the last number isn't saved", async ({
  page,
  yearOnDay,
  sql,
}) => {
  await yearOnDay(32, 31, 31);
  await sql`update draws set saved_at = null where day = 31`;
  await page.goto("/today");
  await button(page, /^1 to 334 /).click();
  await expect(page.locator("[data-coin] circle")).toHaveCount(31);
  await expect(page.locator("[data-amount]")).toHaveText("₱31");
  await button(page, "Draw today's number").click();
  await expect(page.locator("[data-coin] circle")).toHaveCount(334);
  await expect(page.locator("[data-left-over]")).toHaveText("2 numbers not saved yet");
});

test("shows the other phone's pick", async ({ page, yearOnDay, context }) => {
  await yearOnDay(32, 31, 31);
  const other = await context.newPage();
  await page.goto("/today");
  await other.goto("/today");
  await button(page, /^1 to 334 /).click();
  await expect(page.locator("[data-coin] circle")).toHaveCount(334);
  await button(other, /^1 to (28|29|30|31) /).click();
  await expect(other.locator("[data-coin] circle")).toHaveCount(334);
});

test("explains a failed draw and lets it be retried", async ({ page, yearOnDay }) => {
  await yearOnDay(1);
  await page.goto("/today");
  await page.route("**/_actions/**", (route) => route.abort());
  await button(page, "Draw today's number").click();
  await expect(page.getByRole("alert")).toHaveText(/didn't go through/);
  await expect(page.locator("[data-amount]")).toHaveText("₱?");
  await page.unroute("**/_actions/**");
  await button(page, "Draw today's number").click();
  await expect(button(page, "We saved it")).toBeFocused();
});

test("finishes a full coin and offers a new year", async ({ page, yearOnDay }) => {
  await yearOnDay(400, 364);
  await page.goto("/today");
  await button(page, "Draw for day 365").click();
  await expect(page.locator("[data-amount]")).toHaveText("₱365");
  await button(page, "We saved it").click();
  await expect(page.locator("[data-total]")).toHaveText("₱133,590");
  await page.getByRole("link", { name: "Start a new year" }).click();
  await button(page, "Start our year").click();
  await expect(page.locator("[data-total]")).toHaveText("₱0");
});

test("shows both phones the same coin", async ({ page, yearOnDay, browser, deviceCookie }) => {
  await yearOnDay(1);
  const other = await browser.newContext({ baseURL: deviceCookie.url });
  await other.addCookies([deviceCookie]);
  const theirs = await other.newPage();
  await page.goto("/today");
  await theirs.goto("/today");

  // Both draw the same day from pages opened before either draw.
  await Promise.all([
    button(page, "Draw today's number").click(),
    button(theirs, "Draw today's number").click(),
  ]);
  await expect(button(page, "We saved it")).toBeFocused();
  await expect(button(theirs, "We saved it")).toBeFocused();
  const drawn = (await page.locator("[data-amount]").textContent()) ?? "";
  await expect(theirs.locator("[data-amount]")).toHaveText(drawn);

  await button(page, "We saved it").click();
  const both = `₱${(Number(drawn.slice(1)) * 2).toLocaleString("en")}`;
  await expect(page.locator("[data-total]")).toHaveText(both);
  // Coming back to the app on the other phone.
  await theirs.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(theirs.locator("[data-total]")).toHaveText(both);
  await other.close();
});

test("deletes the year after asking", async ({ page, yearOnDay }) => {
  await yearOnDay(3, 2);
  await page.goto("/menu");
  await page.getByText("Delete this year", { exact: true }).click();
  await button(page, "Delete this year for good").click();
  await expect(page).toHaveURL("/start");
});

test("opens with the passphrase, stays open, and locks again", async ({ page, yearOnDay }) => {
  await yearOnDay(1);
  await page.context().clearCookies();
  await page.goto("/");
  await page.getByLabel("Passphrase").fill("not the passphrase");
  await button(page, "Open our coin").click();
  await expect(page.getByRole("alert")).toHaveText(/not the passphrase/);

  await page.getByLabel("Passphrase").fill(`${testPassphrase} `);
  await button(page, "Open our coin").click();
  await expect(page).toHaveURL("/today");
  await page.goto("/");
  await expect(page).toHaveURL("/today");

  await page.goto("/menu");
  await button(page, "Lock this device").click();
  await expect(page).toHaveURL("/");
  await page.goto("/today");
  await expect(page).toHaveURL("/");
});

test("stops one visitor's guessing without blocking others", async ({ page, sql }) => {
  await sql`insert into unlock_attempts (client) select 'stranger' from generate_series(1, 20)`;
  await page.goto("/");
  await page.getByLabel("Passphrase").fill("a wrong guess");
  await button(page, "Open our coin").click();
  await expect(page.getByRole("alert")).toHaveText(/not the passphrase/);

  // 19 more tries from this visitor.
  await sql`
    insert into unlock_attempts (client)
    select client from unlock_attempts, generate_series(1, 19) where client <> 'stranger'
  `;
  await page.getByLabel("Passphrase").fill(testPassphrase);
  await button(page, "Open our coin").click();
  await expect(page.getByRole("alert")).toHaveText(/Too many tries/);
});

test("keeps out devices without the right key", async ({ page, request, deviceCookie }) => {
  await page.context().addCookies([{ ...deviceCookie, value: "made-up" }]);
  for (const name of ["today", "history", "start", "menu"]) {
    // One page can answer to several addresses.
    for (const path of [
      name,
      `${name}/`,
      `${name}.html`,
      `${name}/index.html`,
      `%${name.charCodeAt(0).toString(16)}${name.slice(1)}`,
    ]) {
      const response = await page.request.get(`/${path}`, { maxRedirects: 0 });
      expect(response.status(), path).toBe(302);
      expect(response.headers().location, path).toBe("/");
    }
  }
  const yearId = "00000000-0000-4000-8000-000000000000";
  const headers = { Origin: deviceCookie.url };
  const refused = await Promise.all([
    request.post("/_actions/drawNumber", { headers, data: { yearId, day: 1 } }),
    request.post("/_actions/setSaved", { headers, data: { yearId, day: 1, saved: true } }),
    request.post("/_actions/deleteYear", { headers, multipart: { yearId } }),
    request.post("/_actions/startYear", {
      headers,
      multipart: { currency: "PHP", timeZone: "UTC", start: "today", shares: "2", range: "year" },
    }),
    request.post("/_actions/chooseRange", {
      headers,
      multipart: { yearId, day: "32", range: "year" },
    }),
  ]);
  expect(refused.map((response) => response.status())).toEqual([401, 401, 401, 401, 401]);
  const forged = await request.post("/_actions/deleteYear", {
    headers: { Origin: "https://example.test" },
    multipart: { yearId },
  });
  expect(forged.status()).toBe(403);
});
