import { type Currency, formatMoney } from "./money";

export interface Draw {
  day: number;
  number: number;
  saved: boolean;
}

export interface Year {
  currency: Currency;
  totalDays: number;
  /** Today's day in the year, starting at 1. It keeps counting after the year ends. */
  today: number;
  /** One per day from day 1, in order. */
  draws: Draw[];
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * What the Today screen says. A saved number stays on screen right after saving (`keepLast`), and
 * gives way to the next draw on a later visit.
 */
export function describeYear(year: Year, keepLast = false) {
  const { currency, totalDays, today, draws } = year;
  const waiting = Math.max(0, Math.min(today, totalDays) - draws.length);
  const last = draws.at(-1);
  const shown = last && (!last.saved || waiting === 0 || keepLast) ? last : null;
  const nextDay = draws.length + 1;
  const unsaved = draws.filter((draw) => !draw.saved).length;
  const saved = draws.reduce((sum, draw) => sum + (draw.saved ? draw.number : 0), 0);

  let note = "Draw your number, then save that amount.";
  if (shown && !shown.saved) note = "Put this in your piggy bank or savings app.";
  else if (shown && waiting > 0) note = "Saved. Another draw is waiting.";
  else if (shown && nextDay <= totalDays) note = `Saved. Come back tomorrow for day ${nextDay}.`;
  else if (shown) note = "Saved. That was the last number.";

  return {
    shown,
    nextDay: waiting > 0 ? nextDay : null,
    heading: `Day ${shown?.day ?? nextDay} of ${totalDays}`,
    note,
    drawLabel: nextDay === today ? "Draw today's number" : `Draw for day ${nextDay}`,
    saved,
    goal: formatMoney((totalDays * (totalDays + 1)) / 2, currency),
    leftOver: [
      waiting > 0 && `${plural(waiting, "draw")} waiting`,
      unsaved > 0 && `${plural(unsaved, "number")} not saved yet`,
    ]
      .filter(Boolean)
      .join(", "),
  };
}
