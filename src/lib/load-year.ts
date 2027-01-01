import { sql } from "./database";
import type { Year } from "./year";

/** The current year, or null before the first one starts. */
export async function loadYear(locals: App.Locals) {
  // The middleware already turns locked devices away. This holds even if a page slips past it.
  if (!locals.unlocked) throw new Error("Locked");
  const [year] = await sql<Year[]>`
    select
      id, currency, time_zone as "timeZone", start_date::text as "startDate",
      total_days as "totalDays", shares, day_at(start_date, time_zone, now()) as today,
      (
        select json_agg(json_build_object('firstDay', first_day, 'size', size) order by first_day)
        from ranges where year_id = years.id
      ) as ranges,
      coalesce(
        (
          select json_agg(
            json_build_object('day', day, 'number', number, 'savedAt', saved_at) order by day
          )
          from draws where year_id = years.id
        ),
        '[]'
      ) as draws
    from years order by created_at desc limit 1
  `;
  return year ?? null;
}
