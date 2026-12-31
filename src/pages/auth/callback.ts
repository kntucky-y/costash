import type { APIRoute } from "astro";

export const GET: APIRoute = async ({ locals, redirect, url }) => {
  const code = url.searchParams.get("code");
  if (code) {
    const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
    if (!error) return redirect("/today");
  }
  return redirect("/?problem=google");
};
