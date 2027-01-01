import { ActionError, defineAction } from "astro:actions";
import { DATABASE_URL, PASSPHRASE } from "astro:env/server";
import { z } from "astro/zod";
import postgres from "postgres";
import { sql } from "@/lib/database";
import { clientKey, deviceKey, isSame, KEY_COOKIE } from "@/lib/lock";
import { CURRENCIES } from "@/lib/money";

function requireUnlocked(locals: App.Locals) {
  if (!locals.unlocked) throw new ActionError({ code: "UNAUTHORIZED" });
}

/** Runs a query, and turns a refusal from the database into one the page can explain. */
async function ask<T>(query: PromiseLike<T>) {
  try {
    return await query;
  } catch (error) {
    const isRefusal = error instanceof postgres.PostgresError;
    if (isRefusal && /^(wrong_day|too_early|no_range|year_in_progress)$/.test(error.message)) {
      throw new ActionError({ code: "CONFLICT" });
    }
    if (isRefusal && /^(year_not_found|draw_not_found)$/.test(error.message)) {
      throw new ActionError({ code: "NOT_FOUND" });
    }
    console.error("Database error", isRefusal ? error.code : "connection");
    throw new ActionError({ code: "INTERNAL_SERVER_ERROR" });
  }
}

/** One month's numbers, or those for the rest of the year. */
const range = z.enum(["month", "year"]);
const day = z.number().int().min(1).max(366);

export const server = {
  unlock: defineAction({
    accept: "form",
    input: z.object({ passphrase: z.string().max(200) }),
    handler: async ({ passphrase }, { cookies, clientAddress }) => {
      const client = clientKey(clientAddress, DATABASE_URL);
      const [attempt] = await ask(
        sql<[{ allowed: boolean }]>`select allow_unlock(${client}) as allowed`,
      );
      if (!attempt.allowed) throw new ActionError({ code: "TOO_MANY_REQUESTS" });
      // Phone keyboards like to add a space at the end.
      if (!isSame(passphrase.trim(), PASSPHRASE)) throw new ActionError({ code: "FORBIDDEN" });
      cookies.set(KEY_COOKIE, deviceKey(PASSPHRASE, DATABASE_URL), {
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
    input: z.object({
      currency: z.enum(CURRENCIES),
      timeZone: z.string().min(1).max(64),
      start: z.enum(["today", "january"]),
      shares: z.number().int().min(1).max(2),
      range,
    }),
    handler: async ({ currency, timeZone, start, shares, range }, { locals }) => {
      requireUnlocked(locals);
      await ask(
        sql`
          select start_year(
            ${currency}, ${timeZone}, ${shares}, ${start === "january"}, ${range === "month"}
          )
        `,
      );
    },
  }),

  chooseRange: defineAction({
    accept: "form",
    input: z.object({ yearId: z.uuid(), day, range }),
    handler: async ({ yearId, day, range }, { locals }) => {
      requireUnlocked(locals);
      await ask(sql`select choose_range(${yearId}, ${day}, ${range === "month"})`);
    },
  }),

  drawNumber: defineAction({
    input: z.object({ yearId: z.uuid(), day }),
    handler: async ({ yearId, day }, { locals }) => {
      requireUnlocked(locals);
      const [drawn] = await ask(
        sql<[{ number: number }]>`select draw_number(${yearId}, ${day}) as number`,
      );
      return drawn.number;
    },
  }),

  setSaved: defineAction({
    input: z.object({ yearId: z.uuid(), day, saved: z.boolean() }),
    handler: async ({ yearId, day, saved }, { locals }) => {
      requireUnlocked(locals);
      await ask(sql`select set_saved(${yearId}, ${day}, ${saved})`);
    },
  }),

  deleteYear: defineAction({
    accept: "form",
    input: z.object({ yearId: z.uuid() }),
    handler: async ({ yearId }, { locals }) => {
      requireUnlocked(locals);
      await ask(sql`delete from years where id = ${yearId}`);
    },
  }),
};
