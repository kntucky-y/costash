import { defineConfig, devices } from "@playwright/test";

const port = 4398;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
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
    // Its own server, even while another preview is open.
    command: `npm run build && npm run preview -- --port ${port} --ignore-lock`,
    port,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
