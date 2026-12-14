// UI states, not just pages: mobile menu open/closed (including 320), announcement present/absent,
// hover and focus styles, and the contact form's error state.
import { test, expect } from "@playwright/test";
import { ROUTES, DATE_NO_BANNER, DATE_BANNER } from "../lib/routes.mjs";
import { probe } from "../lib/probe.mjs";
import { applyMode, settle } from "../lib/modes.mjs";
import { ALLOW } from "../allowlist.mjs";

const probeArgs = (w) => ({ touch: w <= 1024, offscreenSel: ALLOW.offscreen, overlapAllow: ALLOW.overlap });
const KEYS = ["hscroll", "wide", "headerOverlap", "headerTall", "textOverlap", "clipped", "offscreenText", "hit"];
const flat = (res, label) => KEYS.flatMap((k) => res[k].map((m) => `[${label}] ${k}: ${m}`));

// ---- Mobile menu open, on every route, at the widths where the menu button is shown, in each text mode ----
const MENU_WIDTHS = [320, 360, 390, 600, 768, 1024];
for (const route of ROUTES) {
  for (const mode of ["normal", "font24", "spacing"]) {
    test(`menu-open ${route} ${mode}`, async ({ page }) => {
      await page.clock.setFixedTime(DATE_BANNER); // banner present: the worst case for the header area
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(route, { waitUntil: "networkidle" });
      await applyMode(page, mode);
      const failures = [];
      for (const w of MENU_WIDTHS) {
        await page.setViewportSize({ width: w, height: 800 });
        await settle(page);
        const toggle = page.locator(".nav-toggle");
        if (!(await toggle.isVisible())) { failures.push(`[${w}] the Menu button is not visible`); continue; }
        if ((await page.locator(".site-nav").isVisible())) { failures.push(`[${w}] menu is open before the click`); }
        await toggle.click();
        await settle(page);
        if (!(await page.locator(".site-nav").isVisible())) failures.push(`[${w}] menu did not open`);
        // The open panel must be fully reachable: inside the viewport horizontally, and either fully inside it
        // vertically or scrollable (max-height + overflow-y:auto).
        const panel = await page.evaluate(() => {
          const n = document.querySelector(".site-nav"), r = n.getBoundingClientRect(), cs = getComputedStyle(n);
          return { l: r.left, r: r.right, b: r.bottom, vh: innerHeight, vw: document.documentElement.clientWidth, oy: cs.overflowY, scrolls: n.scrollHeight > n.clientHeight + 1 };
        });
        if (panel.l < -0.5 || panel.r > panel.vw + 0.5) failures.push(`[${w}] menu panel spans ${panel.l}..${panel.r} of ${panel.vw}`);
        if (panel.b > panel.vh + 1 && !(panel.oy === "auto" || panel.oy === "scroll")) failures.push(`[${w}] menu panel runs off the bottom (${panel.b} > ${panel.vh}) and cannot scroll`);
        failures.push(...flat(await page.evaluate(probe, probeArgs(w)), `${w} menu open`));
        await toggle.click();
      }
      expect(failures.length, `${failures.length} violation(s) on ${route} (menu open, ${mode}):\n${failures.slice(0, 30).join("\n")}`).toBe(0);
    });
  }
}

// ---- Announcement present vs absent: the closure bar is a labelled region directly under the header (and above the hero text on Home) ----
for (const route of ["/", "/courses", "/schedule", "/contact"]) {
  for (const present of [true, false]) {
    test(`announcement ${present ? "present" : "absent"} ${route}`, async ({ page }) => {
      await page.clock.setFixedTime(present ? DATE_BANNER : DATE_NO_BANNER);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route, { waitUntil: "networkidle" });
      const bar = page.getByRole("region", { name: "Schedule announcement" });
      if (!present) { await expect(bar).toHaveCount(0); return; }
      await expect(bar).toHaveCount(1);
      const geo = await page.evaluate(() => {
        const b = document.querySelector(".announcement").getBoundingClientRect();
        const h = document.querySelector("header.site-header").getBoundingClientRect();
        const first = document.querySelector("main h1").getBoundingClientRect();
        return { barTop: b.top, headerBottom: h.bottom, h1Top: first.top };
      });
      expect(geo.barTop, "announcement sits directly under the header").toBeGreaterThanOrEqual(geo.headerBottom - 1);
      expect(geo.barTop - geo.headerBottom, "no gap between header and announcement").toBeLessThan(2);
      expect(geo.h1Top, "announcement is above the page heading").toBeGreaterThan(geo.barTop);
    });
  }
}

// ---- Hover and focus styles ----
const INTERACTIVE = [
  { name: "nav link", sel: ".site-nav a:not(.nav-cta)", route: "/courses", width: 1280 },
  { name: "nav contact button", sel: ".site-nav .nav-cta", route: "/courses", width: 1280 },
  { name: "primary button", sel: "main .btn:not(.btn-ghost)", route: "/", width: 1280 },
  { name: "secondary button", sel: "main .btn-ghost", route: "/", width: 1280 },
  { name: "card link", sel: ".card-link", route: "/", width: 1280 },
  { name: "footer link", sel: ".site-footer a", route: "/", width: 1280 },
  { name: "menu button", sel: ".nav-toggle", route: "/courses", width: 390 },
  { name: "faq summary", sel: ".faq summary", route: "/faq", width: 1280 },
  { name: "text link", sel: "main p a", route: "/privacy", width: 1280 },
];
for (const it of INTERACTIVE) {
  test(`hover+focus style: ${it.name}`, async ({ page }) => {
    await page.setViewportSize({ width: it.width, height: 900 });
    await page.goto(it.route, { waitUntil: "networkidle" });
    await settle(page);
    const el = page.locator(it.sel).first();
    await el.scrollIntoViewIfNeeded();
    const snap = () => el.evaluate((n) => { const c = getComputedStyle(n); return [c.color, c.backgroundColor, c.textDecorationLine, c.textDecorationThickness, c.boxShadow, c.borderTopColor, c.transform].join("|"); });
    await page.mouse.move(0, 0);
    const before = await snap();
    await el.hover();
    await page.waitForTimeout(350); // longer than any transition
    const hovered = await snap();
    expect(hovered, `${it.name}: no visible hover change`).not.toBe(before);
    await page.mouse.move(0, 0);

    // Focus ring: keyboard focus gives a >=2px outline whose color has >=3:1 against what is behind it.
    await page.keyboard.press("Tab"); // make the next focus() count as keyboard-initiated
    await el.focus();
    const ring = await el.evaluate((n) => {
      const cs = getComputedStyle(n);
      const parse = (s) => { let m = s.match(/^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+%?))?\)/); if (m) return { r: +m[1] * 255, g: +m[2] * 255, b: +m[3] * 255, a: m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4] }; m = s.match(/rgba?\(([^)]+)\)/); const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
      const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      let bg = { r: 255, g: 255, b: 255 };
      const layers = [];
      for (let e = n.parentElement; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0) layers.push(c); if (c.a >= 1) break; }
      for (const l of layers.reverse()) bg = { r: bg.r * (1 - l.a) + l.r * l.a, g: bg.g * (1 - l.a) + l.g * l.a, b: bg.b * (1 - l.a) + l.b * l.a };
      const inHero = !!n.closest(".hero");
      if (inHero) bg = { r: 0x23, g: 0x41, b: 0x3b }; // forest overlay behind the hero's controls (pixels are sampled in check:contrast)
      const c = parse(cs.outlineColor);
      const [hi, lo] = [lum(c), lum(bg)].sort((a, b) => b - a);
      return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), ratio: (hi + 0.05) / (lo + 0.05), matches: n.matches(":focus-visible") };
    });
    expect(ring.matches, `${it.name}: :focus-visible must match after keyboard focus`).toBe(true);
    expect(ring.style, `${it.name}: focus outline style`).not.toBe("none");
    expect(ring.width, `${it.name}: focus outline width`).toBeGreaterThanOrEqual(2);
    expect(ring.ratio, `${it.name}: focus ring contrast vs background`).toBeGreaterThanOrEqual(3);
  });
}

// ---- Contact form error state: every invalid field is announced, linked to its message, and the layout holds ----
test("contact form: error state is accessible and does not break layout", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/contact", { waitUntil: "networkidle" });
  const submit = page.locator('form button[type="submit"]');
  await expect(submit, "the form is wired up in production builds (.env.production)").toBeEnabled();

  // Every visible field has a programmatic label.
  const unlabeled = await page.evaluate(() => [...document.querySelectorAll("form input:not([type=hidden]):not(.hp), form select, form textarea")].filter((f) => !(f.labels && f.labels.length) && !f.getAttribute("aria-label") && !f.getAttribute("aria-labelledby")).map((f) => f.id || f.name));
  expect(unlabeled, "fields without a label").toEqual([]);

  await submit.click();
  const state = await page.evaluate(() => {
    const out = {};
    for (const id of ["name", "email", "message"]) {
      const f = document.getElementById(id);
      const d = f.getAttribute("aria-describedby");
      const msg = d && document.getElementById(d);
      out[id] = { invalid: f.getAttribute("aria-invalid"), describedby: d, text: msg ? msg.textContent.trim() : null, shown: !!msg && msg.getBoundingClientRect().height > 0, icon: msg ? getComputedStyle(msg, "::before").content : null };
    }
    out.focused = document.activeElement && document.activeElement.id;
    return out;
  });
  for (const id of ["name", "email", "message"]) {
    expect(state[id].invalid, `${id} aria-invalid`).toBe("true");
    expect(state[id].describedby, `${id} aria-describedby`).toBe(`${id}-error`);
    expect(state[id].text, `${id} error text`).toBeTruthy();
    expect(state[id].shown, `${id} error is visible`).toBe(true);
    expect(state[id].icon, `${id} error has a non-color cue (icon)`).not.toMatch(/^(none|normal)$/);
  }
  expect(state.focused, "focus moves to the first invalid field").toBe("name");

  // Invalid email path too.
  await page.fill("#name", "Test");
  await page.fill("#email", "not-an-email");
  await page.fill("#message", "Hello");
  await submit.click();
  expect(await page.getAttribute("#email", "aria-invalid")).toBe("true");

  // Layout with the error messages showing, at every form-relevant width and in the stress modes.
  const failures = [];
  await page.fill("#name", "");
  await page.fill("#email", "");
  await page.fill("#message", "");
  await submit.click();
  for (const mode of ["normal", "font24", "spacing"]) {
    if (mode !== "normal") await applyMode(page, mode);
    for (const w of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width: w, height: 900 });
      await settle(page);
      failures.push(...flat(await page.evaluate(probe, probeArgs(w)), `${w} error state, ${mode}`));
    }
  }
  expect(failures.length, failures.slice(0, 30).join("\n")).toBe(0);
});
