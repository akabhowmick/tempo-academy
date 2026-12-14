// axe-core on every route in every state, with the best-practice and WCAG 2.2 AA rule sets included.
// Zero violations are required. "Needs review" (incomplete) results are not failures, but they are written to
// qa-report/axe-incomplete.ndjson and triaged by `npm run qa:report`.
import { test, expect } from "@playwright/test";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { ALL_ROUTES, DATE_BANNER, DATE_NO_BANNER, DATE_EVENT } from "../lib/routes.mjs";
import { applyMode, settle } from "../lib/modes.mjs";

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

const STATES = [
  { id: "desktop-1280", w: 1280 },
  { id: "tablet-768", w: 768 },
  { id: "phone-390", w: 390 },
  { id: "phone-320", w: 320 },
  { id: "banner-390", w: 390, date: DATE_BANNER },
  { id: "banner-1280", w: 1280, date: DATE_BANNER },
  { id: "event-390", w: 390, date: DATE_EVENT, only: ["/schedule"] },
  { id: "event-1280", w: 1280, date: DATE_EVENT, only: ["/schedule"] },
  { id: "event-forced-colors-1280", w: 1280, date: DATE_EVENT, forcedColors: true, only: ["/schedule"] },
  { id: "menu-open-390", w: 390, menu: true },
  { id: "menu-open-320", w: 320, menu: true },
  { id: "text-spacing-390", w: 390, mode: "spacing" },
  { id: "text-zoom-200-390", w: 390, mode: "text200" },
  { id: "font-24px-1280", w: 1280, mode: "font24" },
  { id: "reduced-motion-1280", w: 1280, reducedMotion: true },
  { id: "forced-colors-1280", w: 1280, forcedColors: true },
  { id: "prefers-contrast-more-1280", w: 1280, contrast: true },
];

// The site's real CSP forbids injected inline scripts, which is how axe-core has to be loaded. Bypass it for this spec only;
// site.spec.mjs loads every page under the real CSP and fails on any console error or blocked request.
test.use({ bypassCSP: true });

mkdirSync("qa-report", { recursive: true });
for (const route of ALL_ROUTES) {
  for (const st of STATES.filter((x) => !x.only || x.only.includes(route))) {
    test(`axe ${route} ${st.id}`, async ({ page, browserName }) => {
      await page.clock.setFixedTime(st.date ?? DATE_NO_BANNER);
      const media = {};
      if (st.reducedMotion) media.reducedMotion = "reduce";
      if (st.forcedColors) media.forcedColors = "active";
      if (st.contrast) media.contrast = "more";
      if (Object.keys(media).length) await page.emulateMedia(media).catch(() => test.skip(true, `${browserName} cannot emulate ${Object.keys(media)}`));
      await page.setViewportSize({ width: st.w, height: 900 });
      await page.goto(route, { waitUntil: "networkidle" });
      await applyMode(page, st.mode ?? "normal");
      if (st.menu) { await page.locator(".nav-toggle").click(); await settle(page); }
      await page.evaluate(async () => { for (const i of document.images) i.loading = "eager"; await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))); });
      await page.addScriptTag({ content: axeSource });
      // axe-core reads author colors, not the system colors Chromium paints under forced-colors, and reports phantom failures there
      // (author #f5ede0 on a forced white canvas). In that one state color-contrast is replaced by a check of the computed,
      // painted colors below; every other state, and every other rule, runs unchanged.
      const rules = st.forcedColors ? { "color-contrast": { enabled: false } } : {};
      const r = await page.evaluate(({ tags, rules }) => axe.run(document, { runOnly: { type: "tag", values: tags }, rules, resultTypes: ["violations", "incomplete"] }), { tags: TAGS, rules });
      if (st.forcedColors) {
        const bad = await page.evaluate(() => {
          const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
          const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const b = getComputedStyle(n).backgroundColor; const a = b.match(/[\d.]+/g); if (a && (a.length < 4 || +a[3] > 0.99)) return b; } return "rgb(255,255,255)"; };
          const out = [];
          const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let t; (t = w.nextNode()); ) {
            const el = t.parentElement; if (!t.textContent.trim() || !el.checkVisibility() || el.closest("[hidden],script,style,.skip,.hp")) continue;
            const cs = getComputedStyle(el); if (el.getBoundingClientRect().width === 0) continue;
            const l1 = lum(cs.color), l2 = lum(bgOf(el)); const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
            if (ratio < 4.5) out.push(`${el.tagName.toLowerCase()}.${el.className} ${cs.color} on ${bgOf(el)} = ${ratio.toFixed(2)}`);
          }
          return out.slice(0, 6);
        });
        expect(bad, `painted text contrast under forced-colors on ${route}`).toEqual([]);
      }
      for (const inc of r.incomplete) appendFileSync("qa-report/axe-incomplete.ndjson", JSON.stringify({ route, state: st.id, browser: browserName, rule: inc.id, impact: inc.impact, help: inc.help, nodes: inc.nodes.map((n) => ({ target: n.target.join(" "), why: n.any?.[0]?.message ?? n.all?.[0]?.message ?? "" })).slice(0, 6) }) + "\n");
      const lines = r.violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.slice(0, 4).map((n) => n.target.join(" ") + " :: " + (n.failureSummary || "").split("\n").slice(1, 2).join("")).join("\n    ")}`);
      expect(r.violations.length, `${r.violations.length} axe violation(s) on ${route} [${st.id}]:\n${lines.join("\n")}`).toBe(0);
    });
  }
}
