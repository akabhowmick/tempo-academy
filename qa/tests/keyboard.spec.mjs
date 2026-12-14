// Scripted keyboard pass on every route: skip link first, a sensible focus order, a visible ring on every stop,
// nothing keyboard-unreachable, nothing hidden behind the sticky header or the call bar, and the mobile menu's
// aria wiring, Escape handling and focus trap.
import { test, expect } from "@playwright/test";
import { ROUTES, DATE_NO_BANNER } from "../lib/routes.mjs";
import { settle } from "../lib/modes.mjs";

async function describeFocus(page) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); // let focus scrolling finish
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const r = el.getBoundingClientRect();
    // A cross-origin <iframe> cannot take a styled outline while focus is inside it; its wrapper (.map-wrap) draws the ring.
    const ringEl = el.tagName === "IFRAME" && el.parentElement.matches(".map-wrap") ? el.parentElement : el;
    const cs = getComputedStyle(ringEl);
    const parse = (s) => { let m = s.match(/^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+%?))?\)/); if (m) return { r: +m[1] * 255, g: +m[2] * 255, b: +m[3] * 255, a: m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4] }; m = s.match(/rgba?\(([^)]+)\)/); const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
    const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    let bg = { r: 255, g: 255, b: 255 };
    const layers = [];
    for (let e = el.parentElement; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0) layers.push(c); if (c.a >= 1) break; }
    for (const l of layers.reverse()) bg = { r: bg.r * (1 - l.a) + l.r * l.a, g: bg.g * (1 - l.a) + l.g * l.a, b: bg.b * (1 - l.a) + l.b * l.a };
    // Over the hero photo the backdrop is the forest overlay; the pixel-level check lives in check:contrast.
    if (el.closest(".hero") || (el.closest("header") && document.querySelector(".site-header--hero:not(.is-open)") && el.closest("header"))) bg = { r: 0x23, g: 0x41, b: 0x3b };
    const oc = parse(cs.outlineColor);
    const [hi, lo] = [lum(oc), lum(bg)].sort((a, b) => b - a);
    // WCAG 2.4.11 Focus Not Obscured: the focused control must not be hidden behind the sticky header or the fixed call bar.
    // For tall elements (the map) it is enough that a 24px strip is visible; for small ones the whole control must be.
    const headerEl = document.querySelector("header.site-header"), barEl = document.querySelector(".call-bar");
    const stuckHeader = getComputedStyle(headerEl).position === "sticky" || getComputedStyle(headerEl).position === "fixed";
    const hdr = headerEl.getBoundingClientRect();
    const visTop = Math.max(r.top, 0, stuckHeader && scrollY > 0 ? hdr.bottom : 0);
    const barTop = getComputedStyle(barEl).position === "fixed" ? barEl.getBoundingClientRect().top : innerHeight;
    const visBottom = Math.min(r.bottom, innerHeight, barTop);
    const visible = visBottom - visTop;
    const hiddenBy = r.top < visTop ? "header" : "call bar";
    return {
      tag: el.tagName.toLowerCase(), id: el.id, cls: String(el.className || ""), text: (el.textContent || el.getAttribute("aria-label") || el.name || "").trim().slice(0, 30),
      top: r.top + scrollY, left: r.left + scrollX, w: r.width, h: r.height, fixed: !!el.closest(".call-bar,.site-header"),
      outlineStyle: cs.outlineStyle, outlineWidth: parseFloat(cs.outlineWidth), ratio: (hi + 0.05) / (lo + 0.05), shadow: cs.boxShadow,
      obscured: !el.closest(".call-bar, header.site-header") && visible < Math.min(r.height, r.height > 80 ? 24 : r.height) - 0.5,
      obscuredBy: `${hiddenBy} (element y ${Math.round(r.top)}..${Math.round(r.bottom)}, visible ${Math.round(visible)}px, call bar y ${Math.round(barTop)})`,
      headerBottom: hdr.bottom, inViewport: r.bottom > 0 && r.top < innerHeight,
    };
  });
}

for (const route of ROUTES) {
  for (const width of [1280, 390]) {
    test(`keyboard ${route} @${width}`, async ({ page, browserName }) => {
      await page.clock.setFixedTime(DATE_NO_BANNER);
      await page.setViewportSize({ width, height: 800 });
      await page.goto(route, { waitUntil: "networkidle" });
      await settle(page);

      // 1. First Tab reaches a visible skip link.
      await page.keyboard.press("Tab");
      const first = await describeFocus(page);
      expect(first?.cls, "first Tab stop is the skip link").toContain("skip");
      expect(first.inViewport && first.left >= 0 && first.w > 20, "skip link is on screen when focused").toBe(true);
      expect(first.outlineWidth >= 2 || first.shadow !== "none", "skip link shows a focus ring").toBe(true);
      expect(first.obscured, "skip link is not covered by anything").toBe(false);

      // 2. Walk the whole tab order once; check order, ring, obscuring.
      const stops = [first];
      const problems = [];
      for (let i = 0; i < 400; i++) {
        await page.keyboard.press("Tab");
        const s = await describeFocus(page);
        if (!s) break; // focus left the page (browser chrome)
        if (s.cls === first.cls && s.tag === first.tag && stops.length > 2) break; // cycled back to the skip link
        stops.push(s);
      }
      let prev = null;
      for (const s of stops) {
        const ringOk = (s.outlineStyle !== "none" && s.outlineWidth >= 2 && s.ratio >= 3) || (s.shadow !== "none");
        if (!ringOk) problems.push(`focus ring missing or under 3:1 on <${s.tag}> "${s.text}" (outline ${s.outlineStyle} ${s.outlineWidth}px, ${s.ratio.toFixed(2)}:1)`);
        if (s.obscured) problems.push(`<${s.tag}> "${s.text}" is covered by ${s.obscuredBy} when focused (WCAG 2.4.11)`);
        if (prev && !prev.fixed && !s.fixed) {
          // Visual order: moving up the page and not to the right is a jump backwards (moving up and to the right is the next column).
          if (s.top < prev.top - 8 && s.left < prev.left + 8) problems.push(`focus order jumps backwards from "${prev.text}" to "${s.text}"`);
        }
        if (!s.fixed) prev = s;
      }

      // 3. Nothing keyboard-unreachable.
      const reached = new Set(stops.map((s) => `${s.tag}|${s.text}|${Math.round(s.top)}|${Math.round(s.left)}`));
      const all = await page.evaluate(() => [...document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex]")].filter((e) => e.checkVisibility() && e.tabIndex >= 0 && !e.closest(".hp,.skip") && !e.disabled).map((e) => { const r = e.getBoundingClientRect(); return { tag: e.tagName.toLowerCase(), text: (e.textContent || e.getAttribute("aria-label") || e.name || "").trim().slice(0, 30), top: Math.round(r.top + scrollY), left: Math.round(r.left + scrollX) }; }));
      for (const a of all) if (!reached.has(`${a.tag}|${a.text}|${a.top}|${a.left}`)) {
        // Tab positions can shift by a pixel after scrolling; match on tag+text as a fallback.
        if (!stops.some((s) => s.tag === a.tag && s.text === a.text)) problems.push(`<${a.tag}> "${a.text}" was never reached by Tab`);
      }
      expect(problems.length, `${problems.length} keyboard problem(s) on ${route} @${width} (${browserName}):\n${problems.slice(0, 25).join("\n")}`).toBe(0);
    });
  }
}

// ---- Mobile menu: aria wiring, Escape, focus trap ----
for (const route of ["/", "/courses", "/contact"]) {
  for (const width of [320, 390, 768]) {
    test(`menu keyboard ${route} @${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(route, { waitUntil: "networkidle" });
      const toggle = page.locator(".nav-toggle");
      await expect(toggle).toBeVisible();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(toggle).toHaveAttribute("aria-controls", "site-nav");
      expect(await page.locator("#site-nav").count(), "aria-controls points at an element").toBe(1);

      await toggle.focus();
      await page.keyboard.press("Enter");
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator("#site-nav")).toBeVisible();

      // Focus trap: tab through (links + Contact) more times than there are stops; focus never leaves the header.
      const inside = () => page.evaluate(() => !!document.activeElement?.closest("header.site-header"));
      const labels = [];
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Tab");
        expect(await inside(), `after ${i + 1} Tab(s) focus is still inside the open menu`).toBe(true);
        labels.push(await page.evaluate(() => document.activeElement.textContent.trim()));
      }
      expect(new Set(labels).size, `the trap cycles through the menu links (${labels.join(", ")})`).toBeGreaterThanOrEqual(5);
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Shift+Tab");
        expect(await inside(), `after ${i + 1} Shift+Tab(s) focus is still inside the open menu`).toBe(true);
      }

      // Escape closes it and puts focus back on the button.
      await page.keyboard.press("Escape");
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(page.locator("#site-nav")).toBeHidden();
      expect(await page.evaluate(() => document.activeElement?.className), "Escape returns focus to the Menu button").toContain("nav-toggle");
    });
  }
}

// ---- Focus on every link in the header and footer: each shows a ring and is not covered ----
for (const route of ["/", "/courses"]) {
  test(`header and footer links each take focus with a visible ring ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(route, { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    const links = page.locator("header a, footer a");
    const n = await links.count();
    expect(n).toBeGreaterThan(15);
    const bad = [];
    for (let i = 0; i < n; i++) {
      await links.nth(i).focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      const s = await describeFocus(page);
      if (!s || !(s.outlineStyle !== "none" && s.outlineWidth >= 2 && s.ratio >= 3)) bad.push(`${i}: "${s?.text}" ring ${s?.outlineStyle} ${s?.outlineWidth}px ${s?.ratio?.toFixed(2)}:1`);
      if (s?.obscured) bad.push(`${i}: "${s.text}" obscured by ${s.obscuredBy}`);
    }
    expect(bad, bad.join("\n")).toEqual([]);
  });
}
