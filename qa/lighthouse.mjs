// `npm run qa:lighthouse`: Lighthouse (mobile settings, simulated slow 4G) on every route of the built site, served by
// qa/serve.mjs (real headers, brotli, immutable asset caching). Fails under: Performance 90, Accessibility 100,
// Best Practices 100, SEO 100. Writes qa-report/lighthouse.json. Usage: node qa/lighthouse.mjs [--base http://...]
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";
import { ROUTES } from "./lib/routes.mjs";

const baseArg = process.argv.indexOf("--base");
const PORT = 4397;
const BASE = baseArg > -1 ? process.argv[baseArg + 1] : `http://localhost:${PORT}`;
const THRESHOLDS = { performance: 90, accessibility: 100, "best-practices": 100, seo: 100 };
const server = baseArg > -1 ? null : spawn(process.execPath, ["qa/serve.mjs", String(PORT)], { stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }

const chrome = await chromeLauncher.launch({ chromePath: chromium.executablePath(), chromeFlags: ["--headless=new", "--no-sandbox"] });
const rows = [];
for (const route of ROUTES) {
  const { lhr } = await lighthouse(BASE + route, { port: chrome.port, output: "json", logLevel: "error", onlyCategories: Object.keys(THRESHOLDS) });
  const scores = Object.fromEntries(Object.entries(lhr.categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
  const failedAudits = Object.values(lhr.audits).filter((a) => a.score !== null && a.score < 1 && a.scoreDisplayMode !== "informative" && a.scoreDisplayMode !== "notApplicable" && a.scoreDisplayMode !== "manual").map((a) => `${a.id}=${a.score}`);
  const m = lhr.audits;
  rows.push({ route, scores, lcp: m["largest-contentful-paint"]?.displayValue, cls: m["cumulative-layout-shift"]?.displayValue, tbt: m["total-blocking-time"]?.displayValue, fcp: m["first-contentful-paint"]?.displayValue, failedAudits });
  const under = Object.entries(THRESHOLDS).filter(([k, t]) => scores[k] < t).map(([k]) => `${k} ${scores[k]}`);
  console.log(`${under.length ? "UNDER" : "ok   "} ${route.padEnd(34)} perf ${scores.performance} a11y ${scores.accessibility} bp ${scores["best-practices"]} seo ${scores.seo}  LCP ${m["largest-contentful-paint"]?.displayValue} CLS ${m["cumulative-layout-shift"]?.displayValue} TBT ${m["total-blocking-time"]?.displayValue}${under.length ? "  <- " + under.join(", ") + "  [" + failedAudits.join(", ") + "]" : ""}`);
}
await chrome.kill();
server?.kill();
mkdirSync("qa-report", { recursive: true });
writeFileSync("qa-report/lighthouse.json", JSON.stringify(rows, null, 1));
const bad = rows.filter((r) => Object.entries(THRESHOLDS).some(([k, t]) => r.scores[k] < t));
console.log(`\n${rows.length} routes, ${bad.length} under a threshold (performance >= 90, accessibility/best-practices/seo = 100).`);
process.exit(bad.length ? 1 : 0);
