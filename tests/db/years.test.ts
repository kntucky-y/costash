import { execFileSync } from "node:child_process";
import { beforeEach, describe, expect, it } from "vitest";
import { clearEverything, clients, startYearOnDay } from "../local-stack";

const { server, stranger } = clients();

beforeEach(() => clearEverything(server));

/** Runs one query as the database owner, for functions the API doesn't expose. */
const sql = (query: string) =>
  execFileSync(
    "docker",
    ["exec", "supabase_db_alkansya", "psql", "-U", "postgres", "-Atc", query],
    { encoding: "utf8" },
  ).trim();

const start = (currency = "PHP", timeZone = "Asia/Manila") =>
  server.rpc("start_year", { p_currency: currency, p_time_zone: timeZone });
const draw = (id: string, day: number) => server.rpc("draw_number", { p_year_id: id, p_day: day });
const save = (id: string, day: number, saved = true) =>
  server.rpc("set_saved", { p_year_id: id, p_day: day, p_saved: saved });

describe("dates", () => {
  it("counts 366 days only when the year includes February 29", () => {
    const days = (date: string) => sql(`select private.days_from('${date}')`);
    expect(days("2027-01-01")).toBe("365");
    expect(days("2027-02-28")).toBe("365");
    expect(days("2027-03-01")).toBe("366");
    expect(days("2028-01-01")).toBe("366");
    expect(days("2028-02-29")).toBe("365");
    expect(days("2028-03-01")).toBe("365");
  });

  it.each([
    ["Asia/Manila", "2027-01-01 15:59:59+00", "2027-01-01 16:00:00+00"],
    ["America/New_York", "2027-01-02 04:59:59+00", "2027-01-02 05:00:00+00"],
  ])("starts a new day at midnight in %s", (zone, before, after) => {
    const day = (at: string) => sql(`select private.day_at('2027-01-01', '${zone}', '${at}')`);
    expect(day(before)).toBe("1");
    expect(day(after)).toBe("2");
  });
});

describe("starting a year", () => {
  it("begins today, on day 1", async () => {
    await start();
    const { data } = await server.from("years").select("*, today").single();
    expect(data).toMatchObject({ currency: "PHP", today: 1 });
  });

  it("refuses an unknown currency or time zone", async () => {
    expect((await start("XYZ")).error?.code).toBe("23514");
    expect((await start("PHP", "Mars/Base")).error?.message).toBe("unknown_time_zone");
  });

  it("allows one unfinished year, even with two quick taps", async () => {
    const results = await Promise.all([start(), start()]);
    expect(results.filter(({ error }) => error?.message === "year_in_progress")).toHaveLength(1);
    expect((await server.from("years").select("id")).data).toHaveLength(1);
  });
});

describe("drawing", () => {
  it("won't draw early, skip a day or go past today", async () => {
    const id = await startYearOnDay(server, 2);
    expect((await draw(id, 2)).error?.message).toBe("wrong_day");
    expect((await draw(id, 0)).error?.message).toBe("wrong_day");
    expect((await draw(id, 1)).error).toBeNull();
    expect((await draw(id, 2)).error).toBeNull();
    expect((await draw(id, 3)).error?.message).toBe("too_early");
  });

  it("gives one number for simultaneous and repeated draws", async () => {
    const id = await startYearOnDay(server, 5);
    const results = await Promise.all([1, 1, 1, 1].map((day) => draw(id, day)));
    expect(new Set(results.map(({ data }) => data)).size).toBe(1);
    expect((await server.from("draws").select("day")).data).toHaveLength(1);
  });

  it.each([365, 366])(
    "uses every number once in %i days, then allows a new year",
    async (total) => {
      const id = await startYearOnDay(server, 400, total);
      const numbers: number[] = [];
      for (let day = 1; day <= total; day++) {
        const { data, error } = await draw(id, day);
        if (error) throw error;
        numbers.push(data);
      }
      expect(numbers.toSorted((a, b) => a - b)).toEqual(
        Array.from({ length: total }, (_, index) => index + 1),
      );
      expect((await draw(id, total + 1)).error?.message).toBe("wrong_day");

      expect((await start()).error?.message).toBe("year_in_progress");
      await server.from("draws").update({ saved_at: new Date().toISOString() }).eq("year_id", id);
      expect((await start()).error).toBeNull();
    },
  );
});

it("marks a number saved, keeps the first date, and undoes it", async () => {
  const id = await startYearOnDay(server, 1);
  await draw(id, 1);
  const savedAt = async () =>
    (await server.from("draws").select("saved_at").single()).data?.saved_at;

  await save(id, 1);
  const first = await savedAt();
  expect(first).toBeTruthy();
  await save(id, 1);
  expect(await savedAt()).toBe(first);
  await save(id, 1, false);
  expect(await savedAt()).toBeNull();
  expect((await save(id, 2)).error?.message).toBe("draw_not_found");
});

describe("access", () => {
  it("shows strangers nothing and lets them change nothing", async () => {
    const id = await startYearOnDay(server, 3);
    await draw(id, 1);
    const attempts = await Promise.all([
      stranger.from("years").select("id"),
      stranger.from("draws").select("day"),
      stranger.from("unlock_attempts").select("id"),
      stranger.from("years").delete().eq("id", id),
      stranger.from("draws").insert({ year_id: id, day: 2, number: 1 }),
      stranger.from("draws").update({ number: 1 }).eq("year_id", id),
      stranger.rpc("start_year", { p_currency: "PHP", p_time_zone: "UTC" }),
      stranger.rpc("draw_number", { p_year_id: id, p_day: 2 }),
      stranger.rpc("set_saved", { p_year_id: id, p_day: 1, p_saved: true }),
      stranger.rpc("allow_unlock"),
    ]);
    expect(attempts.map(({ error }) => error?.code)).toEqual(Array(10).fill("42501"));
    const { data } = await server.from("draws").select("day, saved_at");
    expect(data).toEqual([{ day: 1, saved_at: null }]);
  });

  it("allows 20 passphrase tries an hour, even all at once", async () => {
    const tries = await Promise.all(Array.from({ length: 25 }, () => server.rpc("allow_unlock")));
    expect(tries.filter(({ data }) => data === true)).toHaveLength(20);

    const anHourAgo = new Date(Date.now() - 3_601_000).toISOString();
    await server.from("unlock_attempts").update({ tried_at: anHourAgo }).not("id", "is", null);
    expect((await server.rpc("allow_unlock")).data).toBe(true);
  });
});

it("deletes the draws with the year", async () => {
  const id = await startYearOnDay(server, 3);
  await draw(id, 1);
  await server.from("years").delete().eq("id", id);
  expect((await server.from("draws").select("day")).data).toEqual([]);
});
