import { button, expect, test } from "./helpers";

test("starts a year with the full total shown first", async ({ page, person }) => {
  expect(person.id).toBeTruthy();
  await page.goto("/today");
  await expect(page).toHaveURL("/start");
  await page.getByLabel("Currency").selectOption("USD");
  await expect(page.locator("[data-goal]")).toHaveText(/^\$6[67],\d{3}$/);
  await button(page, "Start my year").click();
  await expect(page).toHaveURL("/today");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Day 1 of 36[56]$/);
});

test("draws, keeps the number after a refresh, saves and undoes", async ({ page, yearOnDay }) => {
  await yearOnDay(5, 3);
  await page.goto("/today");
  const amount = page.locator("[data-amount]");
  const total = page.locator("[data-total]");
  await expect(total).toHaveText("₱6");
  await expect(page.locator("[data-recent-row]")).toHaveText([/₱3/, /₱2/, /₱1/]);

  await button(page, "Draw for day 4").click();
  await expect(button(page, "I saved it")).toBeFocused();
  const drawn = (await amount.textContent()) ?? "";
  await page.reload();
  await expect(amount).toHaveText(drawn);

  await button(page, "I saved it").click();
  await expect(total).not.toHaveText("₱6");
  await button(page, "Mark as not saved").click();
  await expect(total).toHaveText("₱6");

  // An unsaved number doesn't block the next draw.
  await button(page, "Draw today's number").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Day 5 of 365");
  await button(page, "I saved it").click();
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
  await expect(page.getByRole("listitem")).toHaveCount(5);

  await page.getByRole("link", { name: "Not saved yet" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await button(page, /^I saved it.*day 4$/).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByText("4 of 365 numbers saved.")).toBeVisible();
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
  await expect(button(page, "I saved it")).toBeFocused();
});

test("finishes a full coin and offers a new year", async ({ page, yearOnDay }) => {
  await yearOnDay(400, 364);
  await page.goto("/today");
  await button(page, "Draw for day 365").click();
  await expect(page.locator("[data-amount]")).toHaveText("₱365");
  await button(page, "I saved it").click();
  await expect(page.locator("[data-total]")).toHaveText("₱66,795");
  await page.getByRole("link", { name: "Start a new year" }).click();
  await button(page, "Start my year").click();
  await expect(page.locator("[data-total]")).toHaveText("₱0");
});

test("deletes a year, then the account", async ({ page, yearOnDay }) => {
  await yearOnDay(3, 2);
  await page.goto("/menu");
  await page.getByText("Delete this year", { exact: true }).click();
  await button(page, "Delete this year for good").click();
  await expect(page).toHaveURL("/start");

  await page.goto("/menu");
  await page.getByText("Delete my account", { exact: true }).click();
  await button(page, "Delete my account for good").click();
  await expect(page).toHaveURL("/");
  await page.goto("/today");
  await expect(page).toHaveURL("/");
});

test("signs out", async ({ page, yearOnDay }) => {
  await yearOnDay(1);
  await page.goto("/menu");
  await button(page, "Sign out").click();
  await expect(page).toHaveURL("/");
  await expect(button(page, "Continue with Google")).toBeVisible();
});

test("keeps signed-out visitors and other sites out", async ({ page, request, baseURL }) => {
  for (const path of ["/today", "/history", "/start", "/menu"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/");
  }
  const draw = await request.post("/_actions/drawNumber", {
    headers: { Origin: baseURL ?? "" },
    data: { yearId: "00000000-0000-4000-8000-000000000000", day: 1 },
  });
  expect(draw.status()).toBe(401);
  const forged = await request.post("/auth/sign-out", {
    headers: { Origin: "https://example.test" },
    form: {},
  });
  expect(forged.status()).toBe(403);
});

test("explains a sign-in that didn't finish", async ({ page }) => {
  await page.goto("/auth/callback?error=access_denied");
  await expect(page.getByRole("alert")).toHaveText(/Google sign-in didn't finish/);
});
