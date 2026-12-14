// `npm run qa:lighthouse`: Lighthouse (mobile settings, simulated slow 4G) on every route of the built site, served by
// qa/serve.mjs (real headers, brotli, immutable asset caching). Fails under: Performance 90, Accessibility 100,
// Best Practices 100, SEO 100. Writes qa-report/lighthouse.json. Usage: node qa/lighthouse.mjs [--base http://...] [--only /a,/b]
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";
import { ROUTES } from "./lib/routes.mjs";

const baseArg = process.argv.indexOf("--base");
const PORT = 4397;
const onlyArg = process.argv.indexOf("--only");
const ONLY = onlyArg > -1 ? process.argv[onlyArg + 1].split(",") : null;
const BASE = baseArg > -1 ? process.argv[baseArg + 1] : `http://localhost:${PORT}`;
const THRESHOLDS = { performance: 90, accessibility: 100, "best-practices": 100, seo: 100 };

// DOCUMENTED EXCEPTION (the only one): the "is-crawlable" SEO audit is excluded for routes that are deliberately noindex.
// /thanks is the form thank-you page; it must not be indexed (a search result that lands visitors on a "thank you" page with no
// context is worse than none), so Lighthouse's "Page is blocked from indexing" is the intended outcome and not a defect.
// No threshold is lowered, no other audit or category is touched, and the exception only applies when ALL of these hold:
//   1. the route is listed here, and
//   2. the served HTML really has <meta name="robots" content="...noindex...">, and
//   3. is-crawlable is the audit being excluded (the SEO score is recomputed from Lighthouse's own weights without it).
// If /thanks ever lost its noindex tag, condition 2 fails and the full SEO score applies again.
const NOINDEX_ROUTES = ["/thanks"];
const EXCEPT_AUDIT = "is-crawlable";

/** Recompute a category score from its weighted audits the way Lighthouse does, optionally leaving one audit out. */
function categoryScore(lhr, category, leaveOut) {
  let sum = 0, weight = 0;
  for (const ref of lhr.categories[category].auditRefs) {
    if (ref.id === leaveOut || !ref.weight) continue;
    const a = lhr.audits[ref.id];
    if (a.score === null || a.scoreDisplayMode === "notApplicable" || a.scoreDisplayMode === "manual" || a.scoreDisplayMode === "informative") continue;
    sum += a.score * ref.weight; weight += ref.weight;
  }
  return weight ? sum / weight : 1;
}
const server = baseArg > -1 ? null : spawn(process.execPath, ["qa/serve.mjs", String(PORT)], { stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + "/")).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }

const chrome = await chromeLauncher.launch({ chromePath: chromium.executablePath(), chromeFlags: ["--headless=new", "--no-sandbox"] });
const rows = [];
for (const route of ONLY ?? ROUTES) {
  const { lhr } = await lighthouse(BASE + route, { port: chrome.port, output: "json", logLevel: "error", onlyCategories: Object.keys(THRESHOLDS) });
  const scores = Object.fromEntries(Object.entries(lhr.categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
  // sanity: the recomputation must reproduce Lighthouse's own SEO score before it is trusted for the exception
  if (Math.abs(Math.round(categoryScore(lhr, "seo") * 100) - scores.seo) > 1) throw new Error(`SEO recomputation disagrees with Lighthouse on ${route}: ${Math.round(categoryScore(lhr, "seo") * 100)} vs ${scores.seo}`);
  let exception = null;
  if (NOINDEX_ROUTES.includes(route) && lhr.audits[EXCEPT_AUDIT].score === 0) {
    const html = await (await fetch(BASE + route)).text();
    if (/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html)) {
      exception = { audit: EXCEPT_AUDIT, rawSeo: scores.seo };
      scores.seo = Math.round(categoryScore(lhr, "seo", EXCEPT_AUDIT) * 100);
    }
  }
  const failedAudits = Object.values(lhr.audits).filter((a) => a.score !== null && a.score < 1 && a.scoreDisplayMode !== "informative" && a.scoreDisplayMode !== "notApplicable" && a.scoreDisplayMode !== "manual").map((a) => `${a.id}=${a.score}`);
  const m = lhr.audits;
  rows.push({ route, scores, exception, lcp: m["largest-contentful-paint"]?.displayValue, cls: m["cumulative-layout-shift"]?.displayValue, tbt: m["total-blocking-time"]?.displayValue, fcp: m["first-contentful-paint"]?.displayValue, failedAudits });
  const under = Object.entries(THRESHOLDS).filter(([k, t]) => scores[k] < t).map(([k]) => `${k} ${scores[k]}`);
  console.log(`${under.length ? "UNDER" : "ok   "} ${route.padEnd(34)} perf ${scores.performance} a11y ${scores.accessibility} bp ${scores["best-practices"]} seo ${scores.seo}  LCP ${m["largest-contentful-paint"]?.displayValue} CLS ${m["cumulative-layout-shift"]?.displayValue} TBT ${m["total-blocking-time"]?.displayValue}${exception ? `  (exception: ${exception.audit} excluded, noindex route; raw SEO ${exception.rawSeo})` : ""}${under.length ? "  <- " + under.join(", ") + "  [" + failedAudits.join(", ") + "]" : ""}`);
}
await chrome.kill();
server?.kill();
mkdirSync("qa-report", { recursive: true });
writeFileSync("qa-report/lighthouse.json", JSON.stringify(rows, null, 1));
const bad = rows.filter((r) => Object.entries(THRESHOLDS).some(([k, t]) => r.scores[k] < t));
console.log(`\n${rows.length} routes, ${bad.length} under a threshold (performance >= 90, accessibility/best-practices/seo = 100).`);
process.exit(bad.length ? 1 : 0);
