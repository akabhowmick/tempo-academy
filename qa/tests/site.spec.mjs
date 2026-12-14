// Whole-site checks: no console errors/warnings, no failed requests, every internal link and anchor resolves,
// every external link responds, security headers, 404 page, robots/sitemap.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { ALL_ROUTES, ROUTES, NOT_FOUND_ROUTE, SITEMAP_ROUTES } from "../lib/routes.mjs";

// Third-party embed: the Google Maps iframe on /contact. We stub its document so the suite does not depend on, or
// get noise from, Google's servers. Everything else (fonts, images, scripts, analytics) is real.
const STUBBED_HOSTS = /^https:\/\/www\.google\.com\/maps/;

for (const route of ALL_ROUTES) {
  test(`console and network clean ${route}`, async ({ page }) => {
    const bad = [];
    page.on("console", (m) => {
      if (!["error", "warning"].includes(m.type())) return;
      // The 404 page's own document request is a genuine 404 by design; Chrome logs that one line for it.
      if (route === NOT_FOUND_ROUTE && m.type() === "error" && /status of 404/.test(m.text())) return;
      bad.push(`console.${m.type()}: ${m.text()}`);
    });
    page.on("pageerror", (e) => bad.push(`pageerror: ${e.message}`));
    page.on("requestfailed", (r) => bad.push(`request failed: ${r.url()} ${r.failure()?.errorText}`));
    page.on("response", (r) => { if (r.status() >= 400 && !(r.url().endsWith(route) && route === NOT_FOUND_ROUTE)) bad.push(`HTTP ${r.status()}: ${r.url()}`); });
    await page.route(STUBBED_HOSTS, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>map</title>" }));
    // Plausible analytics is a real third party; keep the request from leaving the machine but answer it 200.
    await page.route(/plausible\.io/, (r) => r.fulfill({ status: 200, contentType: "application/javascript", body: "" }));
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(route, { waitUntil: "networkidle" });
    await page.evaluate(async () => { window.scrollTo(0, document.body.scrollHeight); await new Promise((r) => setTimeout(r, 400)); });
    await page.waitForLoadState("networkidle");
    expect(bad, bad.join("\n")).toEqual([]);
  });
}

// Internal links and in-page anchors, crawled from every route.
test("every internal link and anchor resolves", async ({ page, request }) => {
  const known = new Set(ROUTES);
  const problems = [];
  const seen = new Set();
  for (const route of ROUTES) {
    await page.goto(route, { waitUntil: "networkidle" });
    const links = await page.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")));
    for (const href of links) {
      if (/^(mailto:|tel:|https?:)/.test(href)) continue;
      const [path, hash] = href.split("#");
      const target = path === "" ? route : path;
      const key = `${target}#${hash ?? ""}`;
      if (seen.has(key + "|" + route)) continue;
      seen.add(key + "|" + route);
      if (!known.has(target) && !(target.endsWith("/") && known.has(target.slice(0, -1)))) { problems.push(`${route}: link to ${href} does not match a route`); continue; }
      if (hash) {
        const res = await request.get(target);
        // Anchors are in React-rendered content, so check in a real page.
        await page.goto(target, { waitUntil: "networkidle" });
        const ok = await page.evaluate((h) => !!document.getElementById(h), hash);
        if (!ok) problems.push(`${route}: ${href} points to an id that does not exist on ${target}`);
        await page.goto(route, { waitUntil: "networkidle" });
        void res;
      }
    }
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

// External links: every distinct http(s) href on the site must answer. Sites that refuse automated clients (HTTP 403/429/999
// with a bot-wall) cannot be verified from a script; those are reported in the test output as "unverifiable" (not hidden).
test("every external link responds", async ({ page }) => {
  test.setTimeout(240_000);
  const hrefs = new Map();
  for (const route of ROUTES) {
    await page.goto(route, { waitUntil: "networkidle" });
    for (const h of await page.evaluate(() => [...document.querySelectorAll("a[href^='http'], iframe[src^='http']")].map((a) => a.href || a.src))) {
      if (!h.startsWith(new URL(page.url()).origin)) hrefs.set(h, [...(hrefs.get(h) ?? []), route]);
    }
  }
  const results = [];
  for (const [url, routes] of hrefs) {
    let status = 0, via = "HEAD";
    try {
      let r = await fetch(url, { method: "HEAD", redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; tempo-qa-linkcheck)" }, signal: AbortSignal.timeout(20_000) });
      if (r.status >= 400) { via = "GET"; r = await fetch(url, { redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; tempo-qa-linkcheck)" }, signal: AbortSignal.timeout(20_000) }); }
      status = r.status;
    } catch (e) { status = -1; via = String(e.cause?.code ?? e.message); }
    results.push({ url, status, via, routes: [...new Set(routes)].slice(0, 3) });
  }
  const bad = results.filter((r) => r.status < 200 || r.status >= 400);
  const botWall = bad.filter((r) => [403, 429, 999].includes(r.status));
  const broken = bad.filter((r) => ![403, 429, 999].includes(r.status));
  test.info().annotations.push({ type: "external-links", description: JSON.stringify(results) });
  if (botWall.length) test.info().annotations.push({ type: "UNVERIFIABLE (bot wall)", description: botWall.map((b) => `${b.url} -> ${b.status}`).join("; ") });
  expect(broken, `broken external links:\n${broken.map((b) => `${b.url} -> ${b.status} ${b.via} (on ${b.routes.join(", ")})`).join("\n")}`).toEqual([]);
  expect(botWall, `external links that refuse automated checks (a human must open them):\n${botWall.map((b) => `${b.url} -> ${b.status}`).join("\n")}`).toEqual([]);
});

// Security headers: asserted on the real response from the Netlify-faithful server, which reads netlify.toml.
test("security headers", async ({ request }) => {
  const r = await request.get("/");
  const h = r.headers();
  const csp = h["content-security-policy"] ?? "";
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBeTruthy();
  expect(h["permissions-policy"]).toBeTruthy();
  expect(h["strict-transport-security"]).toMatch(/max-age=\d{7,}/);
  expect(h["x-frame-options"]).toBe("DENY");
  for (const d of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "font-src 'self'"]) expect(csp, `CSP has ${d}`).toContain(d);
  expect(csp, "no wildcard sources").not.toMatch(/\s\*[\s;]|'unsafe-eval'/);
  expect(csp, "no CDN font hosts").not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  const toml = readFileSync("netlify.toml", "utf8");
  for (const k of ["Content-Security-Policy", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy"]) expect(toml, `netlify.toml sets ${k}`).toContain(k);
});

test("404 page: real 404 status, noindex, and a way back", async ({ page }) => {
  const resp = await page.goto(NOT_FOUND_ROUTE, { waitUntil: "networkidle" });
  expect(resp.status()).toBe(404);
  await expect(page.locator("h1")).toHaveCount(1);
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toMatch(/noindex/);
  expect(await page.locator("main a, .error-fallback a").count(), "404 page links back into the site").toBeGreaterThan(0);
});

test("robots.txt and sitemap.xml", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/Sitemap:\s*https:\/\/www\.tempocommunityacademy\.com\/sitemap\.xml/i);
  const sm = await request.get("/sitemap.xml");
  expect(sm.status()).toBe(200);
  expect(SITEMAP_ROUTES.length).toBeGreaterThan(20);
  for (const r of SITEMAP_ROUTES) expect((await request.get(r)).status(), `sitemap URL ${r}`).toBe(200);
});
