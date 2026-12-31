import { defineMiddleware } from "astro:middleware";
import { createUserClient } from "@/lib/supabase/clients";

const memberPages = new Set(["/start", "/today", "/history", "/menu"]);

export const onRequest = defineMiddleware(async (context, next) => {
  if (context.isPrerendered) return next();

  const { locals, request, cookies, url } = context;
  locals.supabase = createUserClient(request, cookies);
  const { data } = await locals.supabase.auth.getClaims();
  locals.user = data ? { id: data.claims.sub, email: data.claims.email ?? "" } : null;

  const isMemberPage = memberPages.has(url.pathname.replace(/\/$/, ""));
  const response = isMemberPage && !locals.user ? context.redirect("/") : await next();
  // Pages hold private data and can refresh the session cookie, so nothing may store them.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
});
