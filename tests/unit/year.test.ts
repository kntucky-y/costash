import { describe, expect, it } from "vitest";
import { sampleYear } from "@/data/sample-year";
import { connect } from "@/lib/connector";
import { dateIn, dateOfDay, daysFrom, daysLeftInMonth, nextJanuary } from "@/lib/dates";
import { CURRENCIES, formatMoney } from "@/lib/money";
import { calendarMonth, describeYear, type Year } from "@/lib/year";

const year = (today: number, saved: boolean[], totalDays = 365, size = totalDays): Year => ({
  id: "test",
  currency: "PHP",
  timeZone: "Asia/Manila",
  startDate: "2027-01-30",
  totalDays,
  shares: 2,
  ranges: [{ firstDay: 1, size }],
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
    expect(calendarMonth(together, 2).days[30]).toMatchObject({ amount: "₱11", each: null });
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

describe("picking the next numbers", () => {
  const month = Array<boolean>(31).fill(true);
  // Starts on January 1, like the example everyone thinks of first.
  const monthly = (today: number, saved = month): Year => ({
    ...year(today, saved, 365, 31),
    startDate: "2027-01-01",
  });

  it("waits for the month to be over", () => {
    const view = describeYear(monthly(31));
    expect(view).toMatchObject({ choices: [], goal: "₱992" });
    expect(view.rangeNote).toBe("Numbers 1 to 31, until January 31");
    expect(view.note).toBe("Saved. Come back tomorrow for day 32.");
  });

  it("offers the next month or what's left of the year", () => {
    const view = describeYear(monthly(32));
    expect(view).toMatchObject({ shown: null, nextDay: null });
    expect(view.note).toBe("Pick which numbers to draw next.");
    expect(view.choices).toEqual([
      { value: "month", label: "1 to 28", detail: "Until February 28. Adds up to ₱812." },
      { value: "year", label: "1 to 334", detail: "Until December 31. Adds up to ₱111,890." },
    ]);
  });

  it("keeps a full coin until something is drawn on the next one", () => {
    const picked = (saved: boolean[]) => ({
      ...monthly(32, saved),
      ranges: [
        { firstDay: 1, size: 31 },
        { firstDay: 32, size: 334 },
      ],
    });
    const view = describeYear(picked(month));
    expect(view).toMatchObject({ nextDay: 32, choices: [], goal: "₱112,882" });
    expect(view.range?.size).toBe(334);
    // Day 31 isn't saved yet, so it stays on screen with its own coin.
    expect(describeYear(picked(month.with(30, false))).range?.size).toBe(31);
  });

  it("has one choice in the last month", () => {
    const view = describeYear({
      ...monthly(335, Array(334).fill(true)),
      ranges: [{ firstDay: 1, size: 334 }],
    });
    expect(view.choices.map(({ label }) => label)).toEqual(["1 to 31"]);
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

describe("calendarMonth", () => {
  const started = year(5, [true, true, true, false]);

  it("lays out a month with what was saved on each date", () => {
    const february = calendarMonth(started, 4);
    // February 1, 2027 is a Monday.
    expect(february).toMatchObject({ name: "February 2027", saved: "₱24", blanks: 1, next: null });
    expect(february.previous).toEqual({ day: 2, name: "January 2027" });
    expect(february.days).toHaveLength(28);
    expect(february.days.slice(0, 4)).toMatchObject([
      { day: 3, date: 1, amount: "₱24", each: "₱12", savedOn: "Feb 1", isOpen: true },
      { day: 4, date: 2, amount: "₱26", savedOn: null, isOpen: true },
      { day: 5, date: 3, amount: null, isOpen: true, isToday: true },
      { day: 6, date: 4, amount: null, isOpen: false },
    ]);
  });

  it("closes the dates before the year starts", () => {
    const january = calendarMonth(started, 1);
    expect(january).toMatchObject({ saved: "₱42", previous: null, next: { day: 3 } });
    expect(january.days.filter(({ isOpen }) => isOpen).map(({ date }) => date)).toEqual([30, 31]);
  });

  it("stays inside the year", () => {
    expect(calendarMonth(started, 300).day).toBe(5);
    expect(calendarMonth(year(-3, []), 1)).toMatchObject({ day: 1, previous: null, next: null });
    const over = calendarMonth(year(400, []), 365);
    expect(over).toMatchObject({ name: "January 2028", next: null });
    expect(over.days.filter(({ isOpen }) => isOpen)).toHaveLength(29);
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

  // The same cases as the database test, so the screen promises what the database does.
  it.each([
    ["2027-01-01", 1, 31],
    ["2027-01-01", 32, 28],
    ["2027-01-01", 40, 20],
    ["2027-01-01", 335, 31],
    ["2028-01-01", 32, 29],
    ["2027-01-15", 1, 31],
    ["2027-01-31", 1, 28],
    ["2027-01-31", 29, 31],
    ["2028-02-29", 1, 29],
    ["2028-02-29", 336, 30],
  ])("from %s, day %i has %i days left in its month", (start, day, days) => {
    expect(daysLeftInMonth(start, day)).toBe(days);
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
