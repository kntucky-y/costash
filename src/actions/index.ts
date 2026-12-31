import { ActionError, defineAction } from "astro:actions";
import { z } from "astro/zod";
import { CURRENCIES } from "@/lib/money";
import { createAdminClient } from "@/lib/supabase/clients";

function requireUser(locals: App.Locals) {
  if (!locals.user) throw new ActionError({ code: "UNAUTHORIZED" });
  return { supabase: locals.supabase, user: locals.user };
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
  startYear: defineAction({
    accept: "form",
    input: z.object({ currency: z.enum(CURRENCIES), timeZone: z.string().min(1).max(64) }),
    handler: async ({ currency, timeZone }, { locals }) => {
      const { supabase } = requireUser(locals);
      const { error } = await supabase.rpc("start_year", {
        p_currency: currency,
        p_time_zone: timeZone,
      });
      if (error) fail(error);
    },
  }),

  drawNumber: defineAction({
    input: z.object({ yearId: z.uuid(), day }),
    handler: async ({ yearId, day }, { locals }) => {
      const { supabase } = requireUser(locals);
      const { data, error } = await supabase.rpc("draw_number", { p_year_id: yearId, p_day: day });
      if (error) fail(error);
      return data;
    },
  }),

  setSaved: defineAction({
    input: z.object({ yearId: z.uuid(), day, saved: z.boolean() }),
    handler: async ({ yearId, day, saved }, { locals }) => {
      const { supabase } = requireUser(locals);
      const { error } = await supabase.rpc("set_saved", {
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
      const { supabase } = requireUser(locals);
      const { error } = await supabase.from("years").delete().eq("id", yearId);
      if (error) fail(error);
    },
  }),

  deleteAccount: defineAction({
    accept: "form",
    handler: async (_, { locals }) => {
      const { supabase, user } = requireUser(locals);
      const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
      if (error) fail(error);
      await supabase.auth.signOut({ scope: "local" });
    },
  }),
};
