import { defineConfig } from "@playwright/test";

// Runs against the e2e build (in-memory Dataverse, see e2e/mock) on the installed Microsoft Edge.
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: "http://localhost:3100",
    channel: "msedge",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    // A production build of the e2e bundle: no dev-server compile/re-optimize pauses mid-test.
    command: "npx vite build --config vite.e2e.config.ts && npx vite preview --config vite.e2e.config.ts",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
