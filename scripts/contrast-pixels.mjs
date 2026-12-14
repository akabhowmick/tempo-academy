// Rendered-pixel contrast for text that sits on an image. Part of `npm run check:contrast` (imported by it).
//
// Design tokens cannot prove contrast over a photo, so this measures the real thing: for every route and every tested
// width it finds each line of text that has a photo (img, video, background-image) directly behind it, hides the text,
// screenshots the page, and compares the text color with EVERY pixel behind that line. The worst pixel decides:
// 4.5:1 for normal text, 3:1 for large text (>= 24px, or >= 18.66px bold). Any miss fails the run.
// Needs a built site: it serves dist/ with qa/serve.mjs, so run `npm run build` first (check:contrast does it if dist/ is absent).
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { ALL_ROUTES, VIEWPORTS, DATE_BANNER, DATE_NO_BANNER } from "../qa/lib/routes.mjs";

const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

/** In-page: every text line that has an image behind it, with its text color, size and rect (page coordinates).
 *  "Has an image behind it" = the line's box overlaps an <img>/<video>/<canvas>, or an element with a CSS background-image,
 *  that does not contain the text. Geometry, not hit-testing, so it works for text far below the first screen. */
function findImageText() {
  const visible = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const pageRect = (e) => { const r = e.getBoundingClientRect(); return { l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY }; };
  const images = [...document.querySelectorAll("body *")]
    .filter((e) => (["IMG", "VIDEO", "CANVAS"].includes(e.tagName) || /url\(/.test(getComputedStyle(e).backgroundImage)) && visible(e) && !e.closest(".skip,.hp"))
    .map((e) => ({ e, ...pageRect(e) }))
    .filter((i) => i.r - i.l > 1 && i.b - i.t > 1);
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || el.closest("script,style,noscript,template,option") || !visible(el) || el.closest(".skip,.hp")) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const cs = getComputedStyle(el);
    for (const q of range.getClientRects()) {
      if (q.width < 2 || q.height < 2) continue;
      const t = { l: q.left + scrollX, t: q.top + scrollY, r: q.right + scrollX, b: q.bottom + scrollY };
      // An ancestor with an opaque fill that does not itself contain the image (the announcement bar, the fixed call bar) sits
      // between the text and that image, so the image is not what the text is read against.
      const occluded = (i) => { for (let a = el; a && a !== document.body; a = a.parentElement) { const m = getComputedStyle(a).backgroundColor.match(/[\d.]+/g); if (m && (m[3] === undefined ? 1 : Number(m[3])) >= 0.99 && !a.contains(i.e)) return true; } return false; };
      const behind = images.some((i) => !i.e.contains(el) && Math.min(t.r, i.r) - Math.max(t.l, i.l) > 1 && Math.min(t.b, i.b) - Math.max(t.t, i.t) > 1 && !occluded(i));
      if (!behind) continue;
      out.push({ x: t.l, y: t.t, w: q.width, h: q.height, size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), color: cs.color, text: n.nodeValue.trim().slice(0, 28), where: el.tagName.toLowerCase() + (el.className ? "." + String(el.className).split(" ")[0] : "") });
    }
  }
  return out;
}

export async function runPixelContrast({ port = 4399 } = {}) {
  const server = spawn(process.execPath, ["qa/serve.mjs", String(port)], { stdio: "ignore" });
  const base = `http://localhost:${port}`;
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base + "/")).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
  const browser = await chromium.launch();
  const problems = [];
  const summary = { routesWithImageText: new Set(), runs: 0, pixels: 0, worst: Infinity, worstWhere: "" };
  try {
    for (const route of ALL_ROUTES) {
      const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
      await page.goto(base + route, { waitUntil: "networkidle" });
      for (const variant of [{ id: "", date: DATE_NO_BANNER }, ...(route === "/" ? [{ id: " +announcement", date: DATE_BANNER }] : [])]) {
        await page.clock.setFixedTime(variant.date);
        await page.goto(base + route, { waitUntil: "networkidle" });
        await page.evaluate(async () => { for (const i of document.images) i.loading = "eager"; await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))); await document.fonts.ready; });
        for (const vp of VIEWPORTS) {
          await page.setViewportSize({ width: vp.w, height: vp.h });
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
          await page.evaluate(() => scrollTo(0, 0));
          const runs = await page.evaluate(findImageText);
          if (!runs.length) continue;
          summary.routesWithImageText.add(route);
          // Hide text (and the outlines that would read as dark pixels), keep the photo and the overlay.
          const hide = await page.addStyleTag({ content: "*{color:transparent!important;text-shadow:none!important;caret-color:transparent!important;-webkit-text-fill-color:transparent!important}.call-bar{display:none!important}.hero .btn,.hero .btn-ghost,.site-header .nav-cta,.site-header .nav-toggle,.brand-band .btn{border-color:transparent!important;background:transparent!important}.site-header--hero:not(.is-open) .brand img{visibility:hidden}" });
          await page.waitForTimeout(120);
          const png = await page.screenshot({ fullPage: true });
          await hide.evaluate((n) => n.remove());
          const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
          for (const r of runs) {
            const m = r.color.match(/[\d.]+/g).map(Number);
            const a = m[3] ?? 1;
            const large = r.size >= 24 || (r.size >= 18.66 && r.weight >= 700);
            const need = large ? 3 : 4.5;
            const x0 = Math.max(0, Math.floor(r.x)), x1 = Math.min(info.width, Math.ceil(r.x + r.w)), y0 = Math.max(0, Math.floor(r.y)), y1 = Math.min(info.height, Math.ceil(r.y + r.h));
            let worst = Infinity;
            for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
              const j = (y * info.width + x) * 3;
              const br = data[j], bg = data[j + 1], bb = data[j + 2];
              // composite the text color over the pixel when it has alpha
              const tl = lum(m[0] * a + br * (1 - a), m[1] * a + bg * (1 - a), m[2] * a + bb * (1 - a));
              const L = lum(br, bg, bb);
              const ratio = (Math.max(tl, L) + 0.05) / (Math.min(tl, L) + 0.05);
              if (ratio < worst) worst = ratio;
              summary.pixels++;
            }
            summary.runs++;
            if (worst < summary.worst) { summary.worst = worst; summary.worstWhere = `${route}${variant.id} @${vp.label} ${r.where} "${r.text}" ${r.size}px`; }
            if (worst < need) problems.push(`${route}${variant.id} @${vp.label}: ${r.where} "${r.text}" (${r.size}px, ${large ? "large" : "normal"}) reaches only ${worst.toFixed(2)}:1 over the photo, needs ${need}:1`);
          }
        }
      }
      await page.context().close();
    }
  } finally {
    await browser.close();
    server.kill();
  }
  return { problems, summary };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { problems, summary } = await runPixelContrast();
  console.log(`pixel contrast: ${summary.runs} text lines over images on ${[...summary.routesWithImageText].join(", ") || "no route"}, ${summary.pixels} pixels, worst ${summary.worst.toFixed(2)}:1 (${summary.worstWhere})`);
  for (const p of problems) console.log("  FAIL " + p);
  process.exit(problems.length ? 1 : 0);
}
