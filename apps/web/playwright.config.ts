import { defineConfig, devices } from "@playwright/test";

// Browser tests (docs/test-plan.md, "Browser"): CI's Stage 2 runs them against the app it starts on its throwaway
// database, signed in as the seeded admin (AUDIT_EMAIL / AUDIT_PASSWORD). Nothing runs them locally (CLAUDE.md).
// One worker: there is one admin, one vault and one database, so the flows run in order.
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  // Visual regression (e2e/visual.spec.ts, O09): baselines live in e2e/visual-baseline/<project>/; a missing one is
  // written by the run (and uploaded with the report), never overwritten.
  snapshotPathTemplate: "e2e/visual-baseline/{projectName}/{arg}{ext}",
  updateSnapshots: "missing",
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]] : "list",
  use: {
    baseURL: process.env.BASE || "http://localhost:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    reducedMotion: "reduce", // steady screens; the swipe and drag still move with the finger
  },
  projects: [
    { name: "setup", testMatch: /\.setup\.ts$/ },
    { name: "desktop", testMatch: /desktop\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Desktop Chrome"], storageState: "e2e/.auth/admin.json" } },
    // A phone with touch input, at the width of most current iPhones (Chromium, so not Safari itself).
    { name: "phone", testMatch: /phone\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, storageState: "e2e/.auth/admin.json" } },
    // Accessibility on every page (e2e/a11y.spec.ts, axe-core): reports only until ENFORCE lists what should fail.
    { name: "a11y", testMatch: /a11y\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Desktop Chrome"], storageState: "e2e/.auth/admin.json" } },
    // No Content-Security-Policy violation on any page (e2e/csp.spec.ts), so the policy can be enforced.
    { name: "csp", testMatch: /csp\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Desktop Chrome"], storageState: "e2e/.auth/admin.json" } },
    // Screenshots of every page for design reviews (e2e/screens.spec.ts): skipped unless SCREENS=1.
    { name: "screens-phone", testMatch: /screens\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, storageState: "e2e/.auth/admin.json" } },
    { name: "screens-laptop", testMatch: /screens\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, storageState: "e2e/.auth/admin.json" } },
    { name: "visual-laptop", testMatch: /visual\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, storageState: "e2e/.auth/admin.json" } },
    { name: "visual-phone", testMatch: /visual\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, storageState: "e2e/.auth/admin.json" } },
    // Core Web Vitals on CI's production build (e2e/vitals.spec.ts): a laptop, and a phone with the CPU slowed 4x.
    { name: "vitals-laptop", testMatch: /vitals\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, storageState: "e2e/.auth/admin.json" } },
    { name: "vitals-phone", testMatch: /vitals\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, storageState: "e2e/.auth/admin.json" } },
    { name: "finance-desktop", testMatch: /finance\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, storageState: "e2e/.auth/admin.json" } },
    { name: "finance-phone", testMatch: /finance\.spec\.ts$/, dependencies: ["setup"], use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, storageState: "e2e/.auth/admin.json" } },
  ],
});
