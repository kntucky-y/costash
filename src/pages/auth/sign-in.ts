import { SITE_URL } from "astro:env/server";
import type { APIRoute } from "astro";

export const POST: APIRoute = async ({ locals, redirect }) => {
  const { data, error } = await locals.supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${SITE_URL}/auth/callback` },
  });
  return redirect(error || !data.url ? "/?problem=google" : data.url, 303);
};
