import { dateIn, dateOfDay, formatDate } from "./dates";
import { type Currency, formatMoney } from "./money";

export interface Draw {
  day: number;
  number: number;
  /** When it was marked saved, or null. */
  savedAt: string | null;
}

export interface Year {
  id: string;
  currency: Currency;
  timeZone: string;
  startDate: string;
  totalDays: number;
  /** Today's day in the year, starting at 1. It keeps counting after the year ends. */
  today: number;
  /** One per day from day 1, in order. */
  draws: Draw[];
}

/** Everyone puts in the drawn amount, so each number counts this many times. */
export const PEOPLE = 2;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export const fullTotal = (totalDays: number) => (PEOPLE * totalDays * (totalDays + 1)) / 2;

const sumSaved = (draws: Draw[]) =>
  draws.reduce((sum, draw) => sum + (draw.savedAt ? draw.number * PEOPLE : 0), 0);

export const isFinished = ({ draws, totalDays }: Year) =>
  draws.length === totalDays && draws.every((draw) => draw.savedAt);

/**
 * What the Today screen says. A saved number stays on screen right after saving (`keepLast`), and
 * gives way to the next draw on a later visit.
 */
export function describeYear(year: Year, keepLast = false) {
  const { currency, totalDays, today, draws, startDate } = year;
  const waiting = Math.max(0, Math.min(today, totalDays) - draws.length);
  const last = draws.at(-1);
  const shown = last && (!last.savedAt || waiting === 0 || keepLast) ? last : null;
  const nextDay = draws.length + 1;
  const unsaved = draws.filter((draw) => !draw.savedAt).length;

  let note = "Draw a number, then each save that amount.";
  if (shown && !shown.savedAt)
    note = `Each of you saves this. Together that's ${formatMoney(shown.number * PEOPLE, currency)}.`;
  else if (shown && waiting > 0) note = "Saved. Another draw is waiting.";
  else if (shown && nextDay <= totalDays) note = `Saved. Come back tomorrow for day ${nextDay}.`;
  else if (shown && unsaved > 0) note = "Saved. Every number is drawn. The rest are in History.";
  else if (shown) note = "Your coin is full. You both saved every number.";

  return {
    shown,
    nextDay: waiting > 0 ? nextDay : null,
    finished: isFinished(year),
    heading: `Day ${shown?.day ?? nextDay} of ${totalDays}`,
    note,
    drawLabel: nextDay === today ? "Draw today's number" : `Draw for day ${nextDay}`,
    saved: sumSaved(draws),
    goal: formatMoney(fullTotal(totalDays), currency),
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
        amount: formatMoney(draw.number * PEOPLE, currency),
      })),
  };
}

/** Every draw, newest first, grouped by month with what was saved in each. */
export function groupByMonth({ draws, startDate, timeZone, currency }: Year, onlyUnsaved = false) {
  const months = new Map<string, Draw[]>();
  for (const draw of draws.toReversed()) {
    if (onlyUnsaved && draw.savedAt) continue;
    const month = dateOfDay(startDate, draw.day).slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), draw]);
  }
  return [...months].map(([month, entries]) => ({
    name: formatDate(`${month}-01`, { month: "long", year: "numeric" }),
    saved: formatMoney(sumSaved(entries), currency),
    entries: entries.map((draw) => ({
      day: draw.day,
      date: formatDate(dateOfDay(startDate, draw.day), {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
      amount: formatMoney(draw.number * PEOPLE, currency),
      each: formatMoney(draw.number, currency),
      savedOn:
        draw.savedAt &&
        formatDate(dateIn(timeZone, new Date(draw.savedAt)), { month: "short", day: "numeric" }),
    })),
  }));
}
