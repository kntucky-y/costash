import { ActionError, defineAction } from "astro:actions";
import { PASSPHRASE, SUPABASE_SECRET_KEY } from "astro:env/server";
import { z } from "astro/zod";
import { database } from "@/lib/database";
import { deviceKey, isSame, KEY_COOKIE } from "@/lib/lock";
import { CURRENCIES } from "@/lib/money";

function requireUnlocked(locals: App.Locals) {
  if (!locals.unlocked) throw new ActionError({ code: "UNAUTHORIZED" });
}

/** Turns a refusal from a database function into one the page can explain. */
function fail(error: { code?: string | undefined; message: string }): never {
  if (/^(wrong_day|too_early|year_in_progress)$/.test(error.message)) {
    throw new ActionError({ code: "CONFLICT" });
  }
  if (/^(year_not_found|draw_not_found)$/.test(error.message)) {
    throw new ActionError({ code: "NOT_FOUND" });
  }
  console.error("Database error", error.code);
  throw new ActionError({ code: "INTERNAL_SERVER_ERROR" });
}

const day = z.number().int().min(1).max(366);

export const server = {
  unlock: defineAction({
    accept: "form",
    input: z.object({ passphrase: z.string().max(200) }),
    handler: async ({ passphrase }, { cookies }) => {
      const { data: allowed, error } = await database.rpc("allow_unlock");
      if (error) fail(error);
      if (!allowed) throw new ActionError({ code: "TOO_MANY_REQUESTS" });
      // Phone keyboards like to add a space at the end.
      if (!isSame(passphrase.trim(), PASSPHRASE)) throw new ActionError({ code: "FORBIDDEN" });
      cookies.set(KEY_COOKIE, deviceKey(PASSPHRASE, SUPABASE_SECRET_KEY), {
        httpOnly: true,
        secure: import.meta.env.PROD,
        sameSite: "lax",
        path: "/",
        maxAge: 365 * 24 * 60 * 60,
      });
    },
  }),

  lock: defineAction({
    accept: "form",
    handler: async (_, { cookies }) => {
      cookies.delete(KEY_COOKIE, { path: "/" });
    },
  }),

  startYear: defineAction({
    accept: "form",
    input: z.object({ currency: z.enum(CURRENCIES), timeZone: z.string().min(1).max(64) }),
    handler: async ({ currency, timeZone }, { locals }) => {
      requireUnlocked(locals);
      const { error } = await database.rpc("start_year", {
        p_currency: currency,
        p_time_zone: timeZone,
      });
      if (error) fail(error);
    },
  }),

  drawNumber: defineAction({
    input: z.object({ yearId: z.uuid(), day }),
    handler: async ({ yearId, day }, { locals }) => {
      requireUnlocked(locals);
      const { data, error } = await database.rpc("draw_number", { p_year_id: yearId, p_day: day });
      if (error) fail(error);
      return data;
    },
  }),

  setSaved: defineAction({
    input: z.object({ yearId: z.uuid(), day, saved: z.boolean() }),
    handler: async ({ yearId, day, saved }, { locals }) => {
      requireUnlocked(locals);
      const { error } = await database.rpc("set_saved", {
        p_year_id: yearId,
        p_day: day,
        p_saved: saved,
      });
      if (error) fail(error);
    },
  }),

  deleteYear: defineAction({
    accept: "form",
    input: z.object({ yearId: z.uuid() }),
    handler: async ({ yearId }, { locals }) => {
      requireUnlocked(locals);
      const { error } = await database.from("years").delete().eq("id", yearId);
      if (error) fail(error);
    },
  }),
};
