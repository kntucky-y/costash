import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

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
    visitor: (): Client => createClient<Database>(stack.url, stack.publishableKey, options),
  };
}

export async function createPerson({ server, visitor }: ReturnType<typeof clients>) {
  const email = `saver-${randomUUID()}@example.test`;
  const password = randomBytes(18).toString("base64url");
  const created = await server.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const client = visitor();
  const signedIn = await client.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;
  return { id: created.data.user.id, client, session: signedIn.data.session };
}

/** A calendar date some days before now, in UTC. */
export const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

/** Starts a year for someone, moved into the past so that today is the given day. */
export async function startYearOnDay(server: Client, client: Client, day: number, totalDays = 365) {
  const { data: id, error } = await client.rpc("start_year", {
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
