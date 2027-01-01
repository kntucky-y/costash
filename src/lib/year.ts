import { dateIn, dateOfDay, daysLeftInMonth, formatDate } from "./dates";
import { type Currency, formatMoney } from "./money";

export interface Draw {
  day: number;
  number: number;
  /** When it was marked saved, or null. */
  savedAt: string | null;
}

/** Days that draw each number from 1 to `size` once, starting on `firstDay`. */
export interface Range {
  firstDay: number;
  size: number;
}

export interface Year {
  id: string;
  currency: Currency;
  timeZone: string;
  startDate: string;
  totalDays: number;
  /** How many times each number is saved: once together, or twice when you each save it. */
  shares: 1 | 2;
  /** Today's day in the year, starting at 1. Below 1 before the year starts, and it keeps counting
   * after the year ends. */
  today: number;
  /** In order, without gaps. Days after the last one have no numbers picked yet. */
  ranges: Range[];
  /** One per day from day 1, in order. */
  draws: Draw[];
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** What every number in these ranges adds up to. */
export const fullTotal = (ranges: Pick<Range, "size">[], shares: number) =>
  ranges.reduce((sum, { size }) => sum + (shares * size * (size + 1)) / 2, 0);

const lastDay = ({ firstDay, size }: Range) => firstDay + size - 1;

const rangeOf = ({ ranges }: Year, day: number) =>
  ranges.find((range) => day >= range.firstDay && day <= lastDay(range));

const sumSaved = (draws: Draw[], shares: number) =>
  draws.reduce((sum, draw) => sum + (draw.savedAt ? draw.number * shares : 0), 0);

export const isFinished = ({ draws, totalDays }: Year) =>
  draws.length === totalDays && draws.every((draw) => draw.savedAt);

/**
 * What the Today screen says. A saved number stays on screen right after saving (`keepLast`), and
 * gives way to the next draw on a later visit.
 */
export function describeYear(year: Year, keepLast = false) {
  const { currency, totalDays, today, draws, startDate, shares, ranges } = year;
  const together = shares === 1;
  const waiting = Math.max(0, Math.min(today, totalDays) - draws.length);
  const last = draws.at(-1);
  const shown = last && (!last.savedAt || waiting === 0 || keepLast) ? last : null;
  const nextDay = draws.length + 1;
  const unsaved = draws.filter((draw) => !draw.savedAt).length;
  const choosing = waiting > 0 && !rangeOf(year, nextDay);
  const range = rangeOf(year, shown?.day ?? nextDay) ?? ranges.at(-1);
  const until = (day: number) =>
    formatDate(dateOfDay(startDate, day), { month: "long", day: "numeric" });
  const monthSize = choosing ? daysLeftInMonth(startDate, nextDay) : 0;
  const yearSize = totalDays - nextDay + 1;

  let note = `Draw a number, then ${together ? "save that amount together" : "each save that amount"}.`;
  if (today < 1) note = "Come back then to draw your first number.";
  else if (choosing && !shown) note = "Pick which numbers to draw next.";
  else if (shown && !shown.savedAt)
    note = together
      ? "Save this amount once, together."
      : `Each of you saves this. Together that's ${formatMoney(shown.number * shares, currency)}.`;
  else if (shown && choosing) note = "Saved. Pick which numbers to draw next.";
  else if (shown && waiting > 0) note = "Saved. Another draw is waiting.";
  else if (shown && nextDay <= totalDays) note = `Saved. Come back tomorrow for day ${nextDay}.`;
  else if (shown && unsaved > 0) note = "Saved. Every number is drawn. The rest are in History.";
  else if (shown)
    note = `Your coin is full. You ${together ? "saved every number together" : "both saved every number"}.`;

  return {
    shown,
    nextDay: waiting > 0 && !choosing ? nextDay : null,
    /** The range on the coin: the shown number's, or the next one's. */
    range,
    rangeNote: range && `Numbers 1 to ${range.size}, until ${until(lastDay(range))}`,
    /** What can be picked next. In the last month, both would be the same. */
    choices: choosing
      ? [
          { value: "month", size: monthSize },
          { value: "year", size: yearSize },
        ]
          .filter(({ value, size }) => value === "year" || size < yearSize)
          .map(({ value, size }) => ({
            value,
            label: `1 to ${size}`,
            detail: `Until ${until(nextDay + size - 1)}. Adds up to ${formatMoney(fullTotal([{ size }], shares), currency)}.`,
          }))
      : [],
    finished: isFinished(year),
    heading:
      today < 1
        ? `Your year starts ${formatDate(startDate, { month: "long", day: "numeric", year: "numeric" })}`
        : `Day ${shown?.day ?? nextDay} of ${totalDays}`,
    note,
    drawLabel: nextDay === today ? "Draw today's number" : `Draw for day ${nextDay}`,
    saved: sumSaved(draws, shares),
    goal: formatMoney(fullTotal(ranges, shares), currency),
    leftOver: [
      waiting > 0 && `${plural(waiting, "draw")} waiting`,
      unsaved > 0 && `${plural(unsaved, "number")} not saved yet`,
    ]
      .filter(Boolean)
      .join(", "),
    recent: draws
      .filter((draw) => draw.savedAt && draw !== shown)
      .slice(-3)
      .reverse()
      .map((draw) => ({
        date: formatDate(dateOfDay(startDate, draw.day), { month: "short", day: "numeric" }),
        amount: formatMoney(draw.number * shares, currency),
      })),
  };
}

/** Every draw, newest first, grouped by month with what was saved in each. */
export function groupByMonth(year: Year, onlyUnsaved = false) {
  const { draws, startDate, timeZone, currency, shares } = year;
  const months = new Map<string, Draw[]>();
  for (const draw of draws.toReversed()) {
    if (onlyUnsaved && draw.savedAt) continue;
    const month = dateOfDay(startDate, draw.day).slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), draw]);
  }
  return [...months].map(([month, entries]) => ({
    name: formatDate(`${month}-01`, { month: "long", year: "numeric" }),
    saved: formatMoney(sumSaved(entries, shares), currency),
    entries: entries.map((draw) => ({
      day: draw.day,
      date: formatDate(dateOfDay(startDate, draw.day), {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
      amount: formatMoney(draw.number * shares, currency),
      each: shares === 2 ? formatMoney(draw.number, currency) : null,
      savedOn:
        draw.savedAt &&
        formatDate(dateIn(timeZone, new Date(draw.savedAt)), { month: "short", day: "numeric" }),
    })),
  }));
}
