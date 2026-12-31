import { SUPABASE_SECRET_KEY, SUPABASE_URL } from "astro:env/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/** Skips every access rule. Callers must check `locals.unlocked` first. */
export const database = createClient<Database>(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
