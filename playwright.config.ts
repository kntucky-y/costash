import { defineConfig, devices } from "@playwright/test";
import { databaseUrl, testPassphrase } from "./tests/database";

// Each size gets its own site and database, so both can run at once. Inside one they take turns,
// because there is only one shared year. Needs the local database: run `npm run db:start` first.
const sizes = [
  { name: "desktop", port: 4398, viewport: { width: 1440, height: 900 }, device: "Desktop Chrome" },
  { name: "phone", port: 4399, viewport: { width: 375, height: 812 }, device: "Pixel 7" },
];

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/setup.ts",
  workers: 2,
  reporter: "list",
  use: { trace: "retain-on-failure" },
  projects: sizes.map(({ name, port, viewport, device }) => ({
    name,
    workers: 1,
    use: { ...devices[device], viewport, baseURL: `http://localhost:${port}` },
  })),
  webServer: sizes.map(({ name, port }) => ({
    // The Vercel adapter has no preview command, so tests use the dev server.
    command: `npx astro dev --port ${port} --ignore-lock`,
    env: { PASSPHRASE: testPassphrase, DATABASE_URL: databaseUrl(`test_${name}`) },
    port,
    reuseExistingServer: false,
    timeout: 60_000,
  })),
});
