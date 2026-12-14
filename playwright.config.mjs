import { defineConfig, devices } from "@playwright/test";

// `npm run qa` builds the site and runs this suite against a Netlify-faithful static server (qa/serve.mjs),
// so the real headers (including the Content-Security-Policy) are in force while the tests run.
const PORT = 4173;
export default defineConfig({
  testDir: "qa/tests",
  fullyParallel: true,
  workers: process.env.QA_WORKERS ? Number(process.env.QA_WORKERS) : 4,
  timeout: 300_000,
  expect: { timeout: 10_000 },
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "qa-report/results.json" }], ...(process.env.CI ? [["html", { outputFolder: "playwright-report", open: "never" }]] : [])],
  outputDir: "qa-report/artifacts",
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  webServer: { command: `node qa/serve.mjs ${PORT}`, url: `http://localhost:${PORT}/`, reuseExistingServer: !process.env.CI, timeout: 30_000 },
  // QA_BROWSERS=chromium runs Chromium only (e.g. on a machine where Playwright's WebKit cannot start). Default: chromium and webkit;
  // add firefox explicitly (QA_BROWSERS=chromium,webkit,firefox).
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  ].filter((p) => (process.env.QA_BROWSERS ?? "chromium,webkit").split(",").includes(p.name)),
});
