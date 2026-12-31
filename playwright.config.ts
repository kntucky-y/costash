import { defineConfig, devices } from "@playwright/test";
import { localStack, testPassphrase } from "./tests/local-stack";

const port = 4398;
// Needs the local database: run `npx supabase start` first.
const stack = localStack();

export default defineConfig({
  testDir: "tests/e2e",
  // One shared year in one database, so tests take turns.
  workers: 1,
  reporter: "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } } },
  ],
  webServer: {
    // Its own server, even while another one is open. The Vercel adapter has no preview command.
    command: `npx astro dev --port ${port} --ignore-lock`,
    env: {
      PASSPHRASE: testPassphrase,
      SUPABASE_URL: stack.url,
      SUPABASE_SECRET_KEY: stack.secretKey,
    },
    port,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
