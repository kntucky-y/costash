import { DATABASE_URL, PASSPHRASE } from "astro:env/server";
import { defineMiddleware } from "astro:middleware";
import { deviceKey, isSame, KEY_COOKIE } from "@/lib/lock";

// Everything else is locked. This checks the matched route, because one page can answer to several
// addresses, such as /history and /history.html. Actions check for themselves.
const openRoutes = new Set(["/", "/404", "/500", "/_actions/[...path]"]);

export const onRequest = defineMiddleware(async (context, next) => {
  if (context.isPrerendered) return next();

  const { locals, cookies, routePattern } = context;
  const key = cookies.get(KEY_COOKIE)?.value ?? "";
  locals.unlocked = isSame(key, deviceKey(PASSPHRASE, DATABASE_URL));

  const mayEnter = locals.unlocked || openRoutes.has(routePattern);
  const response = mayEnter ? await next() : context.redirect("/");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
});
