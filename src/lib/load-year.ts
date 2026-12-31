import type { Currency } from "./money";
import type { UserClient } from "./supabase/clients";
import type { Year } from "./year";

/** The signed-in person's latest year, or null before they start one. */
export async function loadYear(supabase: UserClient): Promise<Year | null> {
  const { data, error } = await supabase
    .from("years")
    .select("id, currency, time_zone, start_date, total_days, today, draws(day, number, saved_at)")
    .order("created_at", { ascending: false })
    .order("day", { referencedTable: "draws" })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not load the year (${error.code})`);
  if (!data) return null;
  return {
    id: data.id,
    // The table only accepts these currencies.
    currency: data.currency as Currency,
    timeZone: data.time_zone,
    startDate: data.start_date,
    totalDays: data.total_days,
    today: data.today ?? 1,
    draws: data.draws.map(({ day, number, saved_at }) => ({ day, number, savedAt: saved_at })),
  };
}
