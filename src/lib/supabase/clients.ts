import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, SUPABASE_URL } from "astro:env/server";
import { createServerClient, parseCookieHeader } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { AstroCookies } from "astro";
import type { Database } from "./database.types";

/** Acts as the signed-in person, so row-level security limits it to their own data. */
export function createUserClient(request: Request, cookies: AstroCookies) {
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    // Nothing in the browser talks to Supabase, so page scripts never need to read the session.
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: import.meta.env.PROD, path: "/" },
    cookies: {
      getAll: () =>
        parseCookieHeader(request.headers.get("Cookie") ?? "").map(({ name, value }) => ({
          name,
          value: value ?? "",
        })),
      setAll: (changes) => {
        for (const { name, value, options } of changes) cookies.set(name, value, options);
      },
    },
  });
}

export type UserClient = ReturnType<typeof createUserClient>;

/** Bypasses row-level security. Only for deleting an account, after checking who is asking. */
export function createAdminClient() {
  return createClient<Database>(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
