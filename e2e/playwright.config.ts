import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { E2E_URLS, E2E_PORTS, requireE2eEnv } from "./support/env";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// The narrated walkthrough (npm run demo:video) is a recording, not a test, so the project
// only exists when that script asks for it; it records its own videos.
const demoProjects = process.env.E2E_DEMO_DIR
  ? [{ name: "demo", testDir: "./demo", testMatch: /\.demo\.ts$/, use: { video: "off" as const, actionTimeout: 30_000 } }]
  : [];

/**
 * Playwright owns the app processes for the run. `reuseExistingServer` is deliberately
 * false: a dev server left running would point at the dev database and the real SMS
 * gateway, so the run aborts instead of silently reusing it.
 */
export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { outputFolder: "./playwright-report", open: "never" }]],
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "api", testMatch: /api\/.*\.spec\.ts/, use: { baseURL: E2E_URLS.backend } },
    { name: "web", testMatch: /web\/.*\.spec\.ts/, use: { ...devices["Desktop Chrome"], baseURL: E2E_URLS.web } },
    { name: "admin", testMatch: /admin\/.*\.spec\.ts/, use: { ...devices["Desktop Chrome"], baseURL: E2E_URLS.admin } },
    ...demoProjects,
  ],
  webServer: [
    {
      name: "backend",
      command: "npx tsx --env-file=.env src/server.ts",
      cwd: path.join(ROOT_DIR, "be"),
      url: `${E2E_URLS.backend}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: "ignore",
      env: {
        PORT: String(E2E_PORTS.backend),
        DATABASE_URL: requireE2eEnv("E2E_DATABASE_URL"),
        FRONT_END_URL: `${E2E_URLS.web},${E2E_URLS.admin}`,
        WEB_APP_URL: E2E_URLS.web,
        STRIPE_WEBHOOK_SECRET: requireE2eEnv("E2E_STRIPE_WEBHOOK_SECRET"),
        SMS_DRIVER: "console",
        // No pacing between texts in tests: the console driver has no phone to protect, and a backlog would delay later SMS waits.
        SMS_SEND_DELAY_MS: "0",
        // Deterministic answers: the Copilot runs its offline logic, never a hosted model, even if be/.env has a key.
        // (A demo recording shows the real model unless it is asked not to: E2E_DEMO_AI=off.)
        AI_FEATURES_ENABLED: process.env.E2E_DEMO_DIR && process.env.E2E_DEMO_AI !== "off" ? "true" : "false",
        // Every test request comes from localhost; the production limit of 3 scans a minute would fail the suite.
        SCAN_RATE_LIMIT_PER_MINUTE: "1000",
        EVENT_REGISTRATION_RATE_LIMIT_PER_MINUTE: "1000",
        // Fast lifecycle sweeps so tests can watch events go live and end within seconds.
        EVENT_STATUS_SYNC_INTERVAL_MS: "1000",
        OCR_SERVICE_URL: process.env.E2E_OCR_URL ?? "http://localhost:8000",
        NODE_ENV: "test",
      },
    },
    {
      name: "web",
      command: `npx next dev --turbo -p ${E2E_PORTS.web}`,
      cwd: path.join(ROOT_DIR, "parklink-web"),
      url: E2E_URLS.web,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { NEXT_PUBLIC_API_URL: E2E_URLS.api },
    },
    {
      name: "admin",
      // Webpack, not Turbopack: see the note in scripts/dev.mjs.
      command: `npx next dev -p ${E2E_PORTS.admin}`,
      cwd: path.join(ROOT_DIR, "parklink-admin"),
      url: `${E2E_URLS.admin}/login`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { NEXT_PUBLIC_API_URL: E2E_URLS.api },
    },
  ],
});
