import { PASSPHRASE, SUPABASE_SECRET_KEY } from "astro:env/server";
import { defineMiddleware } from "astro:middleware";
import { deviceKey, isSame, KEY_COOKIE } from "@/lib/lock";

const lockedPages = new Set(["/start", "/today", "/history", "/menu"]);

export const onRequest = defineMiddleware(async (context, next) => {
  if (context.isPrerendered) return next();

  const { locals, cookies, url } = context;
  const key = cookies.get(KEY_COOKIE)?.value ?? "";
  locals.unlocked = isSame(key, deviceKey(PASSPHRASE, SUPABASE_SECRET_KEY));

  const isLockedPage = lockedPages.has(url.pathname.replace(/\/$/, ""));
  const response = isLockedPage && !locals.unlocked ? context.redirect("/") : await next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
});
