// Document structure and accessibility rules that axe does not fully cover: headings, landmarks, titles, link text,
// alt text, form labels, new-tab links, motion, forced colors, color-scheme, and "not by color alone".
import { test, expect } from "@playwright/test";
import { ROUTES, ALL_ROUTES, NOT_FOUND_ROUTE, ORIGIN, DATE_NO_BANNER } from "../lib/routes.mjs";
import { probe } from "../lib/probe.mjs";
import { settle } from "../lib/modes.mjs";
import { ALLOW } from "../allowlist.mjs";

const GENERIC_LINK_TEXT = /^(read|read more|more|click here|here|link|learn more|details|go|see more|see|view|view more)$/i;

for (const route of ALL_ROUTES) {
  test(`structure ${route}`, async ({ page }) => {
    await page.clock.setFixedTime(DATE_NO_BANNER);
    await page.setViewportSize({ width: 1280, height: 900 });
    const resp = await page.goto(route, { waitUntil: "networkidle" });
    expect(resp.status(), "status").toBe(route === NOT_FOUND_ROUTE ? 404 : 200);
    const d = await page.evaluate(() => {
      const text = (e) => (e.getAttribute("aria-label") || e.textContent || "").replace(/\s+/g, " ").trim();
      const levels = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter((h) => h.checkVisibility()).map((h) => ({ n: Number(h.tagName[1]), t: text(h) }));
      const accName = (a) => {
        if (a.getAttribute("aria-label")) return a.getAttribute("aria-label").trim();
        const lb = a.getAttribute("aria-labelledby");
        if (lb) return lb.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ").trim();
        let t = "";
        a.childNodes.forEach(function walk(n) { if (n.nodeType === 3) t += n.nodeValue; else if (n.nodeType === 1) { if (n.tagName === "IMG") t += n.getAttribute("alt") ?? ""; else if (n.getAttribute("aria-hidden") !== "true") n.childNodes.forEach(walk); } });
        return t.replace(/\s+/g, " ").trim();
      };
      const links = [...document.querySelectorAll("a[href], button")].filter((a) => a.checkVisibility() || a.closest(".site-nav")).map((a) => ({ name: accName(a), href: a.getAttribute("href") }));
      const imgs = [...document.querySelectorAll("img")].map((i) => ({ src: i.getAttribute("src"), alt: i.getAttribute("alt"), w: i.getAttribute("width"), h: i.getAttribute("height"), lazy: i.loading, inLink: !!i.closest("a") }));
      const svgs = [...document.querySelectorAll("svg")].filter((s) => s.checkVisibility()).map((s) => ({ hidden: s.getAttribute("aria-hidden") === "true", label: s.getAttribute("aria-label") || s.querySelector("title")?.textContent || "", role: s.getAttribute("role") }));
      const navs = [...document.querySelectorAll("nav")].map((n) => n.getAttribute("aria-label") || n.getAttribute("aria-labelledby") || "");
      const blank = [...document.querySelectorAll('a[target="_blank"]')].map((a) => ({ name: accName(a), text: a.textContent.trim(), rel: a.getAttribute("rel") || "", href: a.href }));
      const regions = [...document.querySelectorAll("section[aria-label], section[aria-labelledby], [role=region]")].map((r) => r.getAttribute("aria-label") || (r.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ").trim());
      return {
        lang: document.documentElement.lang, title: document.title, levels,
        counts: { header: document.querySelectorAll("header").length, banner: document.querySelectorAll("body > header, body > div > header, header:not(article header):not(section header)").length, main: document.querySelectorAll("main").length, footer: document.querySelectorAll("footer").length },
        navs, links, imgs, svgs, blank, regions,
        desc: document.querySelector('meta[name="description"]')?.content ?? null,
        canonical: document.querySelector('link[rel="canonical"]')?.href ?? null,
        robots: document.querySelector('meta[name="robots"]')?.content ?? null,
        viewport: document.querySelector('meta[name="viewport"]')?.content ?? null,
        colorScheme: document.querySelector('meta[name="color-scheme"]')?.content ?? null,
        cssScheme: getComputedStyle(document.documentElement).colorScheme,
        ogTitle: document.querySelector('meta[property="og:title"]')?.content ?? null,
        ogImage: document.querySelector('meta[property="og:image"]')?.content ?? null,
      };
    });
    const problems = [];
    // Language, title, viewport.
    if (!/^[a-z]{2}(-[A-Z]{2})?$/.test(d.lang)) problems.push(`html lang is "${d.lang}"`);
    if (!d.title || d.title.length < 8) problems.push(`title is "${d.title}"`);
    if (!/width=device-width/.test(d.viewport ?? "") || /user-scalable=no|maximum-scale=1(\.0)?\b/.test(d.viewport ?? "")) problems.push(`viewport meta blocks zoom or is missing: ${d.viewport}`);
    // Headings: exactly one h1, no skipped levels.
    const h1s = d.levels.filter((l) => l.n === 1);
    if (h1s.length !== 1) problems.push(`expected exactly one h1, found ${h1s.length}: ${h1s.map((h) => h.t).join(" | ")}`);
    d.levels.reduce((prev, l) => { if (prev && l.n > prev + 1) problems.push(`heading level skipped: h${prev} -> h${l.n} "${l.t}"`); return l.n; }, 0);
    // Landmarks: one banner, one main, one contentinfo; every nav labelled, labels unique.
    if (d.counts.header !== 1) problems.push(`expected one <header>, found ${d.counts.header}`);
    if (d.counts.main !== 1) problems.push(`expected one <main>, found ${d.counts.main}`);
    if (d.counts.footer !== 1) problems.push(`expected one <footer>, found ${d.counts.footer}`);
    d.navs.forEach((n, i) => { if (!n.trim()) problems.push(`nav #${i + 1} has no accessible label`); });
    if (new Set(d.navs).size !== d.navs.length) problems.push(`nav labels are not unique: ${d.navs.join(", ")}`);
    if (new Set(d.regions).size !== d.regions.length) problems.push(`region labels are not unique: ${d.regions.join(", ")}`);
    // Link / button names.
    for (const l of d.links) {
      if (!l.name) problems.push(`link or button with no accessible name (href ${l.href})`);
      else if (GENERIC_LINK_TEXT.test(l.name)) problems.push(`generic link text "${l.name}" (href ${l.href})`);
    }
    // Images: every <img> has an alt attribute; informative ones have real text, not a file name; width/height set.
    for (const i of d.imgs) {
      if (i.alt === null) problems.push(`img without alt attribute: ${i.src}`);
      else if (i.alt !== "" && (/\.(webp|jpe?g|png|gif|svg)\b/i.test(i.alt) || /^(image|photo|picture|img)\s*\d*$/i.test(i.alt))) problems.push(`img alt looks like a file name or placeholder: "${i.alt}"`);
      if (!i.w || !i.h) problems.push(`img without explicit width/height: ${i.src}`);
    }
    for (const s of d.svgs) if (!s.hidden && !s.label) problems.push("visible <svg> that is neither aria-hidden nor labelled");
    // Links that open a new tab must say so in text.
    for (const b of d.blank) {
      if (!/new (tab|window)/i.test(b.name + " " + b.text)) problems.push(`link opens a new tab without saying so in text: ${b.href}`);
      if (!/noopener/.test(b.rel)) problems.push(`target=_blank link without rel=noopener: ${b.href}`);
    }
    // Head: description, canonical (indexable routes), robots (noindex routes), color-scheme.
    const indexable = !["/thanks", NOT_FOUND_ROUTE].includes(route);
    if (!d.desc || d.desc.length < 40) problems.push(`meta description missing or short: "${d.desc}"`);
    if (indexable && d.canonical !== ORIGIN + (route === "/" ? "/" : route)) problems.push(`canonical is ${d.canonical}, expected ${ORIGIN}${route}`);
    if (!indexable && !/noindex/.test(d.robots ?? "")) problems.push(`noindex page without robots noindex (${d.robots})`);
    if (!d.ogTitle || !d.ogImage) problems.push("missing og:title or og:image");
    if (!/light/.test(d.cssScheme) || d.colorScheme !== "light") problems.push(`color-scheme not declared (css: "${d.cssScheme}", meta: "${d.colorScheme}")`);
    expect(problems.length, `${problems.length} structure problem(s) on ${route}:\n${problems.join("\n")}`).toBe(0);
  });
}

// Unique titles and descriptions across routes (rendered, not just prerendered).
test("page titles and descriptions are unique across routes", async ({ page }) => {
  const titles = new Map(), descs = new Map();
  for (const route of ROUTES) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.querySelector("h1"));
    const { t, d } = await page.evaluate(() => ({ t: document.title, d: document.querySelector('meta[name="description"]')?.content }));
    titles.set(t, [...(titles.get(t) ?? []), route]);
    descs.set(d, [...(descs.get(d) ?? []), route]);
  }
  const dup = [...titles].filter(([, r]) => r.length > 1).map(([t, r]) => `title "${t}" on ${r.join(", ")}`).concat([...descs].filter(([, r]) => r.length > 1).map(([t, r]) => `description "${String(t).slice(0, 50)}..." on ${r.join(", ")}`));
  expect(dup, dup.join("\n")).toEqual([]);
});

// ---- Color is never the only cue ----
test("not by color alone: active nav item, inline links, error messages", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/courses", { waitUntil: "networkidle" });
  const active = await page.evaluate(() => { const a = document.querySelector('.site-nav a[aria-current="page"]'); const c = getComputedStyle(a); return { has: !!a, shadow: c.boxShadow, deco: c.textDecorationLine, weight: c.fontWeight }; });
  expect(active.has, "current page link has aria-current").toBe(true);
  expect(active.shadow !== "none" || active.deco !== "none", "current page link has a non-color cue (underline bar)").toBe(true);
  for (const route of ["/about", "/contact", "/privacy", "/schedule"]) {
    await page.goto(route, { waitUntil: "networkidle" });
    const bare = await page.evaluate(() => [...document.querySelectorAll("main p a, main li a")].filter((a) => a.checkVisibility() && !a.classList.contains("btn") && !a.classList.contains("card-link") && !a.classList.contains("tap") && getComputedStyle(a).display === "inline" && !getComputedStyle(a).textDecorationLine.includes("underline")).map((a) => a.textContent.trim().slice(0, 30)));
    expect(bare, `inline links in running text must be underlined (${route})`).toEqual([]);
  }
});

// ---- Motion: nothing animates or transitions under prefers-reduced-motion ----
for (const route of ["/", "/gallery", "/courses", "/faq"]) {
  test(`reduced motion respected ${route}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(route, { waitUntil: "networkidle" });
    const moving = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll("*")) for (const pseudo of [null, "::before", "::after"]) {
        const c = getComputedStyle(el, pseudo);
        const td = c.transitionDuration.split(",").some((s) => parseFloat(s) > 0.001 && c.transitionProperty !== "none");
        const ad = c.animationName !== "none" && c.animationDuration.split(",").some((s) => parseFloat(s) > 0.001);
        if (td || ad) out.push(el.tagName.toLowerCase() + "." + el.className + (pseudo ?? "") + ` ${c.transitionDuration}/${c.animationName}`);
      }
      return { out: out.slice(0, 10), smooth: getComputedStyle(document.documentElement).scrollBehavior };
    });
    expect(moving.out, "elements still animate under reduced motion").toEqual([]);
    expect(moving.smooth).not.toBe("smooth");
  });
}

// ---- Windows high contrast (forced-colors) and prefers-contrast: more keep layout, borders and focus rings ----
for (const [id, media] of [["forced-colors", { forcedColors: "active" }], ["prefers-contrast-more", { contrast: "more" }]]) {
  for (const route of ["/", "/courses", "/contact", "/faq"]) {
    test(`${id} ${route}`, async ({ page, browserName }) => {
      await page.emulateMedia(media).catch(() => test.skip(true, `${browserName} cannot emulate ${id}`));
      for (const w of [390, 1280]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.goto(route, { waitUntil: "networkidle" });
        await settle(page);
        const res = await page.evaluate(probe, { touch: w <= 1024, offscreenSel: ALLOW.offscreen, overlapAllow: ALLOW.overlap });
        const lay = ["hscroll", "wide", "headerOverlap", "textOverlap", "clipped", "offscreenText", "hit"].flatMap((k) => res[k].map((m) => `[${w}] ${k}: ${m}`));
        expect(lay, lay.slice(0, 15).join("\n")).toEqual([]);
        // Buttons and fields must keep a visible edge (in forced colors a fill is dropped, so a border has to carry the shape).
        const edges = await page.evaluate(() => [...document.querySelectorAll(".btn, .nav-cta, .nav-toggle, input:not([type=hidden]):not(.hp), select, textarea")].filter((e) => e.checkVisibility() || e.closest(".site-nav")).filter((e) => e.checkVisibility()).filter((e) => { const c = getComputedStyle(e); return !(parseFloat(c.borderTopWidth) >= 1 && c.borderTopStyle !== "none"); }).map((e) => e.className || e.tagName));
        expect(edges, `${id}: controls without a border`).toEqual([]);
        // Focus ring survives.
        await page.keyboard.press("Tab");
        await page.keyboard.press("Tab");
        const ring = await page.evaluate(() => { const c = getComputedStyle(document.activeElement); return { s: c.outlineStyle, w: parseFloat(c.outlineWidth) }; });
        expect(ring.s !== "none" && ring.w >= 2, `${id}: focus ring visible (${ring.s} ${ring.w}px)`).toBe(true);
      }
    });
  }
}
