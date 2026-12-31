import { describe, expect, it } from "vitest";
import { sampleYear } from "@/data/sample-year";
import { connect } from "@/lib/connector";
import { CURRENCIES, formatMoney } from "@/lib/money";
import { describeYear, type Year } from "@/lib/year";

const year = (today: number, saved: boolean[], totalDays = 365): Year => ({
  currency: "PHP",
  totalDays,
  today,
  draws: saved.map((isSaved, index) => ({ day: index + 1, number: index + 10, saved: isSaved })),
});

describe("describeYear", () => {
  it("offers today's draw on a new day", () => {
    const view = describeYear(year(3, [true, true]));
    expect(view).toMatchObject({ shown: null, nextDay: 3, drawLabel: "Draw today's number" });
    expect(view.saved).toBe(21);
  });

  it("names the day when catching up", () => {
    const view = describeYear(year(5, [true, true]));
    expect(view.drawLabel).toBe("Draw for day 3");
    expect(view.leftOver).toBe("3 draws waiting");
  });

  it("shows an unsaved number without blocking the next draw", () => {
    const view = describeYear(year(3, [true, false]));
    expect(view.shown?.number).toBe(11);
    expect(view.nextDay).toBe(3);
    expect(view.saved).toBe(10);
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
    expect(done.note).toBe("Saved. That was the last number.");
  });

  it("totals a normal and a leap year", () => {
    expect(describeYear(year(1, [])).goal).toBe("₱66,795");
    expect(describeYear(year(1, [], 366)).goal).toBe("₱67,161");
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
