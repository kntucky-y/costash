const DAY_MS = 86_400_000;

/** Calendar dates are "2027-01-31" strings, handled in UTC so no time zone can shift them. */
const parse = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** The calendar date right now in a time zone. */
export function dateIn(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const read = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${read("year")}-${read("month")}-${read("day")}`;
}

/** The date of a day in a year, where day 1 is the start. */
export const dateOfDay = (start: string, day: number) =>
  new Date(parse(start) + (day - 1) * DAY_MS).toISOString().slice(0, 10);

/** How many days a year starting on this date has. Matches `days_from` in the database. */
export function daysFrom(start: string) {
  const next = new Date(parse(start));
  // A February 29 start ends on February 28, the way Postgres counts it.
  if (start.endsWith("-02-29")) next.setUTCDate(28);
  next.setUTCFullYear(next.getUTCFullYear() + 1);
  return Math.round((next.getTime() - parse(start)) / DAY_MS);
}

/** How many days are left in the year's month on this day, counting it. Months run from the start
 * date. Matches `days_left_in_month` in the database. */
export function daysLeftInMonth(start: string, day: number) {
  const [year = 0, month = 0, date = 0] = start.split("-").map(Number);
  let end = 0;
  for (let months = 0; end < day; months++) {
    // Day 0 of a month is the last day of the one before, for starts such as January 31.
    const last = new Date(Date.UTC(year, month + months + 1, 0)).getUTCDate();
    end = (Date.UTC(year, month + months, Math.min(date, last)) - parse(start)) / DAY_MS;
  }
  return end - day + 1;
}

/** The next January 1, or the same date when it is one. Matches `start_year` in the database. */
export const nextJanuary = (date: string) =>
  date.endsWith("-01-01") ? date : `${Number(date.slice(0, 4)) + 1}-01-01`;

export const formatDate = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" }).format(parse(date));
