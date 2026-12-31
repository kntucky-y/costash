import { DATABASE_URL } from "astro:env/server";
import postgres from "postgres";

const url = new URL(DATABASE_URL);
const isLocal = url.hostname === "localhost";
// Neon adds options such as sslmode=require, which this client reads as "encrypt, but don't check
// who answers". The certificate is always checked here instead.
url.search = "";

/** Callers must check `locals.unlocked` first. */
export const sql = postgres(url.href, {
  ssl: isLocal ? false : "verify-full",
  // Neon's pooler shares connections, so each copy of the site needs only one and lets go early.
  max: 1,
  idle_timeout: 20,
  prepare: false,
});
