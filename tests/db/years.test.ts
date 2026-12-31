import { execFileSync } from "node:child_process";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type Client, clients, createPerson, daysAgo, startYearOnDay } from "../local-stack";

const stack = clients();
const { server, visitor } = stack;
type Person = Awaited<ReturnType<typeof createPerson>>;

let ana: Person;
let ben: Person;

beforeAll(async () => {
  ben = await createPerson(stack);
});
beforeEach(async () => {
  ana = await createPerson(stack);
});

/** Runs one query as the database owner, for functions the API doesn't expose. */
const sql = (query: string) =>
  execFileSync(
    "docker",
    ["exec", "supabase_db_alkansya", "psql", "-U", "postgres", "-Atc", query],
    { encoding: "utf8" },
  ).trim();

const start = (client: Client, currency = "PHP", timeZone = "Asia/Manila") =>
  client.rpc("start_year", { p_currency: currency, p_time_zone: timeZone });
const draw = (client: Client, id: string, day: number) =>
  client.rpc("draw_number", { p_year_id: id, p_day: day });
const save = (client: Client, id: string, day: number, saved = true) =>
  client.rpc("set_saved", { p_year_id: id, p_day: day, p_saved: saved });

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
    await start(ana.client);
    const { data } = await ana.client.from("years").select("*, today").single();
    expect(data).toMatchObject({ user_id: ana.id, currency: "PHP", today: 1 });
  });

  it("refuses an unknown currency or time zone", async () => {
    expect((await start(ana.client, "XYZ")).error?.code).toBe("23514");
    expect((await start(ana.client, "PHP", "Mars/Base")).error?.message).toBe("unknown_time_zone");
  });

  it("allows one unfinished year, even with two quick taps", async () => {
    const results = await Promise.all([start(ana.client), start(ana.client)]);
    expect(results.filter(({ error }) => error?.message === "year_in_progress")).toHaveLength(1);
    expect((await ana.client.from("years").select("id")).data).toHaveLength(1);
  });
});

describe("drawing", () => {
  it("won't draw early, skip a day or go past today", async () => {
    const id = await startYearOnDay(server, ana.client, 2);
    expect((await draw(ana.client, id, 2)).error?.message).toBe("wrong_day");
    expect((await draw(ana.client, id, 0)).error?.message).toBe("wrong_day");
    expect((await draw(ana.client, id, 1)).error).toBeNull();
    expect((await draw(ana.client, id, 2)).error).toBeNull();
    expect((await draw(ana.client, id, 3)).error?.message).toBe("too_early");
  });

  it("gives one number for simultaneous and repeated draws", async () => {
    const id = await startYearOnDay(server, ana.client, 5);
    const results = await Promise.all([1, 1, 1, 1].map((day) => draw(ana.client, id, day)));
    expect(new Set(results.map(({ data }) => data)).size).toBe(1);
    expect((await ana.client.from("draws").select("day")).data).toHaveLength(1);
  });

  it.each([365, 366])(
    "uses every number once in %i days, then allows a new year",
    async (total) => {
      const id = await startYearOnDay(server, ana.client, 400, total);
      const numbers: number[] = [];
      for (let day = 1; day <= total; day++) {
        const { data, error } = await draw(ana.client, id, day);
        if (error) throw error;
        numbers.push(data);
      }
      expect(numbers.toSorted((a, b) => a - b)).toEqual(
        Array.from({ length: total }, (_, index) => index + 1),
      );
      expect((await draw(ana.client, id, total + 1)).error?.message).toBe("wrong_day");

      expect((await start(ana.client)).error?.message).toBe("year_in_progress");
      await server.from("draws").update({ saved_at: new Date().toISOString() }).eq("year_id", id);
      expect((await start(ana.client)).error).toBeNull();
    },
  );
});

it("marks a number saved, keeps the first date, and undoes it", async () => {
  const id = await startYearOnDay(server, ana.client, 1);
  await draw(ana.client, id, 1);
  const savedAt = async () =>
    (await ana.client.from("draws").select("saved_at").single()).data?.saved_at;

  await save(ana.client, id, 1);
  const first = await savedAt();
  expect(first).toBeTruthy();
  await save(ana.client, id, 1);
  expect(await savedAt()).toBe(first);
  await save(ana.client, id, 1, false);
  expect(await savedAt()).toBeNull();
  expect((await save(ana.client, id, 2)).error?.message).toBe("draw_not_found");
});

describe("privacy", () => {
  it("hides a year from everyone else and stops them changing it", async () => {
    const id = await startYearOnDay(server, ana.client, 3);
    await draw(ana.client, id, 1);

    for (const other of [ben.client, visitor()]) {
      expect((await other.from("years").select("id").eq("id", id)).data ?? []).toEqual([]);
      expect((await other.from("draws").select("day").eq("year_id", id)).data ?? []).toEqual([]);
      expect((await draw(other, id, 2)).error).not.toBeNull();
      expect((await save(other, id, 1)).error).not.toBeNull();
      await other.from("years").delete().eq("id", id);
    }
    const { data } = await ana.client.from("draws").select("day, saved_at");
    expect(data).toEqual([{ day: 1, saved_at: null }]);
  });

  it("never lets people write rows directly", async () => {
    const id = await startYearOnDay(server, ana.client, 3);
    await draw(ana.client, id, 1);
    const year = {
      user_id: ana.id,
      currency: "PHP",
      time_zone: "UTC",
      start_date: daysAgo(9),
      total_days: 365,
    };
    const attempts = await Promise.all([
      ana.client.from("years").insert(year),
      ana.client
        .from("years")
        .update({ start_date: daysAgo(300) })
        .eq("id", id),
      ana.client.from("draws").insert({ year_id: id, day: 2, number: 1 }),
      ana.client.from("draws").update({ number: 1 }).eq("year_id", id),
      ana.client.from("draws").delete().eq("year_id", id),
    ]);
    expect(attempts.map(({ error }) => error?.code)).toEqual(Array(5).fill("42501"));
  });

  it("deletes the draws with the year, and everything with the account", async () => {
    const id = await startYearOnDay(server, ana.client, 3);
    await draw(ana.client, id, 1);
    await ana.client.from("years").delete().eq("id", id);
    expect((await server.from("draws").select("day").eq("year_id", id)).data).toEqual([]);

    const again = await startYearOnDay(server, ana.client, 3);
    await server.auth.admin.deleteUser(ana.id);
    expect((await server.from("years").select("id").eq("id", again)).data).toEqual([]);
  });
});
