import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { clearDatabase, connect, createDatabase, startYearOnDay } from "../database";

const sql = connect("test_rules");

beforeAll(() => createDatabase("test_rules"));
beforeEach(() => clearDatabase(sql));
afterAll(() => sql.end());

const start = (currency = "PHP", timeZone = "Asia/Manila") =>
  sql`select start_year(${currency}, ${timeZone})`;
const draw = async (id: string, day: number) => {
  const [row] = await sql<[{ number: number }]>`select draw_number(${id}, ${day}) as number`;
  return row.number;
};
const save = (id: string, day: number, saved = true) =>
  sql`select set_saved(${id}, ${day}, ${saved})`;

describe("dates", () => {
  it.each([
    ["2027-01-01", 365],
    ["2027-02-28", 365],
    ["2027-03-01", 366],
    ["2028-01-01", 366],
    ["2028-02-29", 365],
    ["2028-03-01", 365],
  ])("a year from %s has %i days", async (date, days) => {
    expect(await sql`select days_from(${date}::date) as days`).toEqual([{ days }]);
  });

  it.each([
    ["Asia/Manila", "2027-01-01 15:59:59+00", "2027-01-01 16:00:00+00"],
    ["America/New_York", "2027-01-02 04:59:59+00", "2027-01-02 05:00:00+00"],
  ])("starts a new day at midnight in %s", async (zone, before, after) => {
    const rows = await sql`
      select
        day_at('2027-01-01', ${zone}, ${before}::text::timestamptz) as before,
        day_at('2027-01-01', ${zone}, ${after}::text::timestamptz) as after
    `;
    expect(rows).toEqual([{ before: 1, after: 2 }]);
  });
});

describe("starting a year", () => {
  it("begins today, on day 1", async () => {
    await start();
    expect(
      await sql`select currency, day_at(start_date, time_zone, now()) as today from years`,
    ).toEqual([{ currency: "PHP", today: 1 }]);
  });

  it("can wait for January 1 and save each number once", async () => {
    await sql`select start_year('PHP', 'Asia/Manila', 1, true)`;
    const [year] = await sql`
      select
        id, shares, to_char(start_date, 'MM-DD') as starts, total_days = days_from(start_date) as fits,
        start_date - (now() at time zone time_zone)::date as wait
      from years
    `;
    expect(year).toMatchObject({ shares: 1, starts: "01-01", fits: true });
    expect(year?.wait).toBeGreaterThanOrEqual(0);
    expect(year?.wait).toBeLessThan(366);
    if (year?.wait > 0) await expect(draw(year?.id, 1)).rejects.toThrow("too_early");
  });

  it("refuses other shares", async () => {
    await expect(sql`select start_year('PHP', 'UTC', 3)`).rejects.toMatchObject({ code: "23514" });
  });

  it("refuses an unknown currency or time zone", async () => {
    await expect(start("XYZ")).rejects.toMatchObject({ code: "23514" });
    await expect(start("PHP", "Mars/Base")).rejects.toThrow("unknown_time_zone");
  });

  it("allows one unfinished year, even with two quick taps", async () => {
    const results = await Promise.allSettled([start(), start()]);
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(await sql`select id from years`).toHaveLength(1);
  });
});

describe("drawing", () => {
  it("won't draw early, skip a day or go past today", async () => {
    const id = await startYearOnDay(sql, 2);
    await expect(draw(id, 2)).rejects.toThrow("wrong_day");
    await expect(draw(id, 0)).rejects.toThrow("wrong_day");
    await draw(id, 1);
    await draw(id, 2);
    await expect(draw(id, 3)).rejects.toThrow("too_early");
  });

  it("gives one number for simultaneous and repeated draws", async () => {
    const id = await startYearOnDay(sql, 5);
    const numbers = await Promise.all([1, 1, 1, 1].map((day) => draw(id, day)));
    expect(new Set(numbers).size).toBe(1);
    expect(await sql`select day from draws`).toHaveLength(1);
  });

  it.each([365, 366])(
    "uses every number once in %i days, then allows a new year",
    async (total) => {
      const id = await startYearOnDay(sql, 400, total);
      const numbers: number[] = [];
      for (let day = 1; day <= total; day++) numbers.push(await draw(id, day));
      expect(numbers.toSorted((a, b) => a - b)).toEqual(
        Array.from({ length: total }, (_, index) => index + 1),
      );
      await expect(draw(id, total + 1)).rejects.toThrow("wrong_day");

      await expect(start()).rejects.toThrow("year_in_progress");
      await sql`update draws set saved_at = now()`;
      await start();
    },
  );
});

it("marks a number saved, keeps the first date, and undoes it", async () => {
  const id = await startYearOnDay(sql, 1);
  await draw(id, 1);
  const savedAt = async () => (await sql`select saved_at::text from draws`)[0]?.saved_at;

  await save(id, 1);
  const first = await savedAt();
  expect(first).toBeTruthy();
  await save(id, 1);
  expect(await savedAt()).toBe(first);
  await save(id, 1, false);
  expect(await savedAt()).toBeNull();
  await expect(save(id, 2)).rejects.toThrow("draw_not_found");
});

it("allows each visitor 20 passphrase tries an hour, even all at once", async () => {
  const attempt = (client = "one") => sql`select allow_unlock(${client}) as allowed`;
  const tries = await Promise.all(Array.from({ length: 25 }, () => attempt()));
  expect(tries.filter(([row]) => row?.allowed)).toHaveLength(20);

  expect(await attempt("another")).toEqual([{ allowed: true }]);

  await sql`update unlock_attempts set tried_at = now() - interval '61 minutes'`;
  expect(await attempt()).toEqual([{ allowed: true }]);
  expect(await sql`select tried_at from unlock_attempts`).toHaveLength(1);
});

it("stops at 1,000 tries an hour from everyone", async () => {
  await sql`insert into unlock_attempts (client) select n::text from generate_series(1, 999) as n`;
  expect(await sql`select allow_unlock('last') as allowed`).toEqual([{ allowed: true }]);
  expect(await sql`select allow_unlock('late') as allowed`).toEqual([{ allowed: false }]);
});

it("deletes the draws with the year", async () => {
  const id = await startYearOnDay(sql, 3);
  await draw(id, 1);
  await sql`delete from years where id = ${id}`;
  expect(await sql`select day from draws`).toHaveLength(0);
});
