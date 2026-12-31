import { describe, expect, it } from "vitest";
import { sampleYear } from "@/data/sample-year";
import { connect } from "@/lib/connector";
import { dateIn, dateOfDay, daysFrom, nextJanuary } from "@/lib/dates";
import { CURRENCIES, formatMoney } from "@/lib/money";
import { describeYear, groupByMonth, type Year } from "@/lib/year";

const year = (today: number, saved: boolean[], totalDays = 365): Year => ({
  id: "test",
  currency: "PHP",
  timeZone: "Asia/Manila",
  startDate: "2027-01-30",
  totalDays,
  shares: 2,
  today,
  draws: saved.map((isSaved, index) => ({
    day: index + 1,
    number: index + 10,
    // Late on January 31 in UTC, which is already February 1 in Manila.
    savedAt: isSaved ? "2027-01-31T20:00:00Z" : null,
  })),
});

describe("describeYear", () => {
  it("offers today's draw on a new day", () => {
    const view = describeYear(year(3, [true, true]));
    expect(view).toMatchObject({ shown: null, nextDay: 3, drawLabel: "Draw today's number" });
    expect(view.saved).toBe(42);
  });

  it("names the day when catching up", () => {
    const view = describeYear(year(5, [true, true]));
    expect(view.drawLabel).toBe("Draw for day 3");
    expect(view.leftOver).toBe("3 draws waiting");
  });

  it("shows an unsaved number without blocking the next draw", () => {
    const view = describeYear(year(3, [true, false]));
    expect(view.shown?.number).toBe(11);
    expect(view.note).toBe("Each of you saves this. Together that's ₱22.");
    expect(view.nextDay).toBe(3);
    expect(view.saved).toBe(20);
    expect(view.leftOver).toBe("1 draw waiting, 1 number not saved yet");
  });

  it("keeps a number on screen right after saving it", () => {
    expect(describeYear(year(3, [true, true]), true).shown?.number).toBe(11);
  });

  it("says when to come back", () => {
    const view = describeYear(year(2, [true, true]));
    expect(view.nextDay).toBeNull();
    expect(view.note).toBe("Saved. Come back tomorrow for day 3.");
  });

  it("lets a late user finish, and stops at the last day", () => {
    expect(describeYear(year(400, [true, true], 4)).leftOver).toBe("2 draws waiting");
    const done = describeYear(year(400, [true, true], 2));
    expect(done.nextDay).toBeNull();
    expect(done.note).toBe("Your coin is full. You both saved every number.");
    expect(done.finished).toBe(true);
    const almost = describeYear(year(400, [false, true], 2));
    expect(almost.finished).toBe(false);
    expect(almost.note).toBe("Saved. Every number is drawn. The rest are in History.");
  });

  it("lists the last three savings, without the number on screen", () => {
    const { recent } = describeYear(year(5, [true, true, false, true, true]), true);
    expect(recent).toEqual([
      { date: "Feb 2", amount: "₱26" },
      { date: "Jan 31", amount: "₱22" },
      { date: "Jan 30", amount: "₱20" },
    ]);
  });

  it("counts each number once when saving together", () => {
    const together = { ...year(3, [true, false]), shares: 1 as const };
    const view = describeYear(together);
    expect(view).toMatchObject({ saved: 10, goal: "₱66,795" });
    expect(view.note).toBe("Save this amount once, together.");
    expect(groupByMonth(together)[0]?.entries[0]).toMatchObject({ amount: "₱11", each: null });
  });

  it.each([0, -40])("waits for a year that hasn't started (day %i)", (today) => {
    const view = describeYear(year(today, []));
    expect(view).toMatchObject({ shown: null, nextDay: null, finished: false, leftOver: "" });
    expect(view.heading).toBe("Your year starts January 30, 2027");
    expect(view.note).toBe("Come back then to draw your first number.");
  });

  it("totals a normal and a leap year", () => {
    expect(describeYear(year(1, [])).goal).toBe("₱133,590");
    expect(describeYear(year(1, [], 366)).goal).toBe("₱134,322");
  });
});

it("formats every currency without cents", () => {
  expect(CURRENCIES.map((currency) => formatMoney(1214, currency))).toEqual([
    "₱1,214",
    "$1,214",
    "€1,214",
    "£1,214",
    "$1,214",
    "$1,214",
    "$1,214",
    "¥1,214",
  ]);
});

it("bends the connector once, or not at all when there's no room", () => {
  expect(connect({ x: 0, y: 50 }, { x: 100, y: 20 })).toBe("M0 50H70L100 20");
  expect(connect({ x: 0, y: 0 }, { x: 10, y: 90 })).toBe("M0 0L10 90");
});

it("never repeats a number in the sample", () => {
  expect(new Set(sampleYear.draws.map((draw) => draw.number)).size).toBe(sampleYear.draws.length);
});

describe("groupByMonth", () => {
  it("totals what was saved in each month, newest first", () => {
    const months = groupByMonth(year(4, [true, true, true, false]));
    expect(months.map(({ name, saved }) => [name, saved])).toEqual([
      ["February 2027", "₱24"],
      ["January 2027", "₱42"],
    ]);
    expect(months[0]?.entries).toEqual([
      { day: 4, date: "Tue, Feb 2", amount: "₱26", each: "₱13", savedOn: null },
      { day: 3, date: "Mon, Feb 1", amount: "₱24", each: "₱12", savedOn: "Feb 1" },
    ]);
  });

  it("can show only what isn't saved yet", () => {
    const months = groupByMonth(year(4, [true, true, true, false]), true);
    expect(months.flatMap(({ entries }) => entries.map(({ day }) => day))).toEqual([4]);
  });
});

describe("dates", () => {
  it("changes day at midnight in the person's time zone", () => {
    const now = new Date("2027-01-01T16:00:00Z");
    expect(dateIn("Asia/Manila", now)).toBe("2027-01-02");
    expect(dateIn("America/New_York", now)).toBe("2027-01-01");
  });

  // The same cases as the database test, so both agree on how long a year is.
  it.each([
    ["2027-01-01", 365],
    ["2027-02-28", 365],
    ["2027-03-01", 366],
    ["2028-01-01", 366],
    ["2028-02-29", 365],
    ["2028-03-01", 365],
  ])("starts on %s and lasts %i days", (start, days) => {
    expect(daysFrom(start)).toBe(days);
  });

  it("finds the next January 1", () => {
    expect(nextJanuary("2026-12-31")).toBe("2027-01-01");
    expect(nextJanuary("2027-01-01")).toBe("2027-01-01");
    expect(nextJanuary("2027-01-02")).toBe("2028-01-01");
  });

  it("finds the date of a day", () => {
    expect(dateOfDay("2027-01-01", 1)).toBe("2027-01-01");
    expect(dateOfDay("2027-01-01", 365)).toBe("2027-12-31");
  });
});
