import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const resolve = { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } };

export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      {
        resolve,
        // Needs the local database: run `npx supabase start` first.
        test: { name: "db", include: ["tests/db/**/*.test.ts"], testTimeout: 30_000 },
      },
    ],
  },
});
