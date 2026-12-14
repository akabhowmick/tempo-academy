// `npm run check:content`: content parity. Renders every sitemap route on PRODUCTION and on THIS BUILD, extracts the visible
// text and the image alt text, diffs them per route, and fails on any difference that is not in qa/content-allowlist.json.
// The allowlist is approved by the site owner in the PR conversation; it must stay empty until they approve an entry.
// Usage: node qa/check-content.mjs [--prod https://www.tempocommunityacademy.com]
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { SITEMAP_ROUTES, ORIGIN, DATE_NO_BANNER } from "./lib/routes.mjs";

const prodArg = process.argv.indexOf("--prod");
const PROD = prodArg > -1 ? process.argv[prodArg + 1] : ORIGIN;
const PORT = 4398;
const allow = JSON.parse(readFileSync(new URL("./content-allowlist.json", import.meta.url), "utf8")).approved ?? [];

const server = spawn(process.execPath, ["qa/serve.mjs", String(PORT)], { stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
const browser = await chromium.launch();

async function extract(base, route) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await page.clock.setFixedTime(DATE_NO_BANNER); // same "today" on both sides so date-driven content matches
  let status = 0;
  try {
    const resp = await page.goto(base + route, { waitUntil: "networkidle", timeout: 45_000 });
    status = resp?.status() ?? 0;
    await page.evaluate(async () => { for (const i of document.images) i.loading = "eager"; await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))); });
    // Visually hidden text (screen-reader-only, e.g. "(opens in a new tab)") is not visible copy: take it out before reading.
    await page.addStyleTag({ content: ".visually-hidden,.sr-only{display:none !important}" });
    const d = await page.evaluate(() => ({
      lines: document.body.innerText.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean),
      alts: [...document.images].map((i) => (i.getAttribute("alt") ?? "").trim()).filter(Boolean),
    }));
    await page.context().close();
    return { status, ...d };
  } catch (e) { await page.context().close(); return { status: -1, lines: [], alts: [], error: String(e.message).slice(0, 120) }; }
}

/** Longest-common-subsequence line diff: returns {removed: [...only in prod], added: [...only in build]}. */
// Comparison is case-insensitive: the redesign sets some labels in capitals with CSS text-transform, which changes how the
// text renders but not the copy. Reported strings keep their original case.
const same = (x, y) => x.toLowerCase() === y.toLowerCase();
function diff(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = same(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const removed = [], added = [];
  let i = 0, j = 0;
  while (i < n && j < m) { if (same(a[i], b[j])) { i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) removed.push(a[i++]); else added.push(b[j++]); }
  while (i < n) removed.push(a[i++]);
  while (j < m) added.push(b[j++]);
  return { removed, added };
}

const isApproved = (route, kind, text) => allow.some((a) => (a.route === route || a.route === "*") && a.kind === kind && a.text === text);
const report = [];
let unapproved = 0, routesDiffering = 0;
for (const route of SITEMAP_ROUTES) {
  const [prod, build] = [await extract(PROD, route), await extract(`http://localhost:${PORT}`, route)];
  const entries = [];
  if (prod.status !== 200) entries.push({ kind: "route", text: `production returned ${prod.status}${prod.error ? " " + prod.error : ""} for ${route}` });
  if (build.status !== 200) entries.push({ kind: "route", text: `build returned ${build.status} for ${route}` });
  for (const [label, a, b] of [["text", prod.lines, build.lines], ["alt", prod.alts, build.alts]]) {
    const d = diff(a, b);
    for (const t of d.removed) entries.push({ kind: `removed-${label}`, text: t });
    for (const t of d.added) entries.push({ kind: `added-${label}`, text: t });
  }
  const bad = entries.filter((e) => !isApproved(route, e.kind, e.text));
  if (entries.length) routesDiffering++;
  unapproved += bad.length;
  report.push({ route, entries, bad });
  console.log(`${bad.length ? "DIFF" : "same"}  ${route}  (${bad.length} unapproved${entries.length - bad.length ? `, ${entries.length - bad.length} allowlisted` : ""})`);
}
await browser.close();
server.kill();

mkdirSync("qa-report", { recursive: true });
const md = ["# Content parity: production vs this build", "", `Production: ${PROD}. Build: dist/. ${SITEMAP_ROUTES.length} routes, rendered at 1280 wide with a fixed date.`, "`removed-*` = text on production that is not in the build. `added-*` = text in the build that is not on production.", ""];
for (const r of report) {
  if (!r.bad.length) continue;
  md.push(`## ${r.route}`, ...r.bad.map((e) => `- **${e.kind}**: ${e.text}`), "");
}
writeFileSync("qa-report/content-diff.md", md.join("\n"));
writeFileSync("qa-report/content-allowlist.proposed.json", JSON.stringify({ _note: "PROPOSAL ONLY. Copy entries into qa/content-allowlist.json only after the site owner approves each one.", approved: report.flatMap((r) => r.bad.filter((e) => e.kind !== "route").map((e) => ({ route: r.route, kind: e.kind, text: e.text, note: "" }))) }, null, 1));
console.log(`\n${unapproved} unapproved difference(s) across ${routesDiffering} of ${SITEMAP_ROUTES.length} routes. Details: qa-report/content-diff.md`);
process.exit(unapproved ? 1 : 0);
