import { execFileSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export const testPassphrase = "a passphrase for tests";

export type Client = SupabaseClient<Database>;

/** Asks the Supabase CLI for the local stack's address and keys, so no test needs an .env file. */
export function localStack() {
  const output = execFileSync("npx", ["supabase", "status", "-o", "env"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const read = (key: string) => {
    const value = output.match(new RegExp(`^${key}="?([^"\\n]+)"?$`, "m"))?.[1];
    if (!value) throw new Error(`The local Supabase stack did not report ${key}. Is it running?`);
    return value;
  };
  const url = read("API_URL");
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) {
    throw new Error("Tests only run against a local stack.");
  }
  return { url, publishableKey: read("PUBLISHABLE_KEY"), secretKey: read("SECRET_KEY") };
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };

export function clients(stack = localStack()) {
  return {
    server: createClient<Database>(stack.url, stack.secretKey, options),
    /** Anyone on the internet, with the key Supabase treats as public. */
    stranger: createClient<Database>(stack.url, stack.publishableKey, options),
  };
}

/** Empties the local database. There is one shared year, so tests can't run side by side. */
export async function clearEverything(server: Client) {
  const years = await server.from("years").delete().not("id", "is", null);
  const attempts = await server.from("unlock_attempts").delete().not("id", "is", null);
  if (years.error ?? attempts.error) throw years.error ?? attempts.error;
}

/** A calendar date some days before now, in UTC. */
export const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

/** Starts the year, moved into the past so that today is the given day. */
export async function startYearOnDay(server: Client, day: number, totalDays = 365) {
  const { data: id, error } = await server.rpc("start_year", {
    p_currency: "PHP",
    p_time_zone: "UTC",
  });
  if (error) throw error;
  const moved = await server
    .from("years")
    .update({ start_date: daysAgo(day - 1), total_days: totalDays })
    .eq("id", id);
  if (moved.error) throw moved.error;
  return id;
}
