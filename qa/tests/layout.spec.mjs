// Geometry checks for every route, at every width, in every stress mode, in Chromium and WebKit.
import { test, expect } from "@playwright/test";
import { ALL_ROUTES, VIEWPORTS, TOUCH_MAX_WIDTH, DATE_BANNER, DATE_NO_BANNER, DATE_EVENT } from "../lib/routes.mjs";
import { probe, probeBottom } from "../lib/probe.mjs";
import { applyMode, settle, loadAll } from "../lib/modes.mjs";
import { ALLOW } from "../allowlist.mjs";

const VARIANTS = [
  { id: "normal", mode: "normal", date: DATE_NO_BANNER },
  { id: "banner-present", mode: "normal", date: DATE_BANNER },
  { id: "text-zoom-200", mode: "text200", date: DATE_NO_BANNER },
  { id: "font-24px", mode: "font24", date: DATE_NO_BANNER },
  { id: "text-spacing-1.4.12", mode: "spacing", date: DATE_NO_BANNER },
  { id: "banner+font-24px", mode: "font24", date: DATE_BANNER },
  { id: "webfonts-blocked", mode: "normal", date: DATE_NO_BANNER, blockFonts: true },
  // The event notice (with its new-tab sign-up button) only exists on /schedule between now and 2026-12-12.
  { id: "event-present", mode: "normal", date: DATE_EVENT, only: ["/schedule"] },
  { id: "event+text-zoom-200", mode: "text200", date: DATE_EVENT, only: ["/schedule"] },
  { id: "event+font-24px", mode: "font24", date: DATE_EVENT, only: ["/schedule"] },
  { id: "event+text-spacing-1.4.12", mode: "spacing", date: DATE_EVENT, only: ["/schedule"] },
];
const KEYS = ["hscroll", "wide", "headerOverlap", "headerTall", "textOverlap", "clipped", "offscreenText", "hit"];

async function run(page, vp, route) {
  await page.setViewportSize({ width: vp.w, height: vp.h });
  await settle(page);
  const res = await page.evaluate(probe, {
    touch: vp.w <= TOUCH_MAX_WIDTH,
    offscreenSel: ALLOW.offscreen,
    overlapAllow: ALLOW.overlap,
  });
  const lines = [];
  for (const k of KEYS) for (const m of res[k]) lines.push(`[${vp.label}] ${k}: ${m}`);
  if (vp.w <= 720) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const m of await page.evaluate(probeBottom)) lines.push(`[${vp.label}] bottomCover: ${m}`);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  return lines;
}

for (const route of ALL_ROUTES) {
  for (const v of VARIANTS.filter((x) => !x.only || x.only.includes(route))) {
    test(`layout ${route} ${v.id}`, async ({ page }) => {
      await page.clock.setFixedTime(v.date);
      if (v.blockFonts) await page.route("**/*.{woff2,woff}", (r) => r.abort());
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(route, { waitUntil: "networkidle" });
      await applyMode(page, v.mode);
      await loadAll(page);
      const failures = [];
      for (const vp of VIEWPORTS) failures.push(...(await run(page, vp, route)));
      expect(failures.length, `${failures.length} layout violation(s) on ${route} [${v.id}]:\n${failures.slice(0, 40).join("\n")}${failures.length > 40 ? `\n... and ${failures.length - 40} more` : ""}`).toBe(0);
    });
  }

  // Reflow (WCAG 1.4.10): 400% zoom of a 1280x1024 window is a 320x256 CSS px viewport. Vertical scrolling is fine;
  // needing to scroll sideways as well is not.
  test(`layout ${route} reflow-400%`, async ({ page }) => {
    await page.clock.setFixedTime(DATE_NO_BANNER);
    await page.setViewportSize({ width: 320, height: 256 });
    await page.goto(route, { waitUntil: "networkidle" });
    await settle(page);
    await loadAll(page);
    const lines = await run(page, { w: 320, h: 256, label: "320x256 (400% zoom)" }, route);
    expect(lines.length, `reflow at 400% zoom on ${route}:\n${lines.slice(0, 40).join("\n")}`).toBe(0);
  });
}

// Cumulative layout shift while the page loads, cold cache, with the real headers (and real font files).
// Layout-shift entries only exist in Chromium, so this is skipped (and said so) in WebKit.
for (const route of ALL_ROUTES) {
  for (const width of [390, 1280]) {
    test(`cls ${route} @${width}`, async ({ browser, browserName }) => {
      test.skip(browserName !== "chromium", "PerformanceObserver layout-shift is Chromium-only; WebKit CLS must be checked by a human or in Chrome");
      const ctx = await browser.newContext({ viewport: { width, height: 800 } });
      const page = await ctx.newPage();
      await page.clock.setFixedTime(DATE_NO_BANNER);
      await page.addInitScript(() => {
        window.__cls = 0;
        window.__shifts = [];
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__shifts.push({ v: +e.value.toFixed(4), nodes: (e.sources || []).map((s) => s.node && (s.node.nodeName + "." + (s.node.className || ""))) }); }
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(route, { waitUntil: "networkidle" });
      await page.waitForTimeout(1500);
      const { cls, shifts } = await page.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts }));
      await ctx.close();
      expect(cls, `CLS ${cls.toFixed(4)} on ${route} @${width}: ${JSON.stringify(shifts)}`).toBeLessThan(0.02);
    });
  }
}
