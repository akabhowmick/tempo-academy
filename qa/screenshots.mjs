// `npm run qa:screenshots`: every route at 360, 768 and 1440 (full page), plus the mobile menu open at 360, into
// qa-screenshots/, and one contact-sheet page (index.html) and PDF (contact-sheet.pdf) to scan them all in a few minutes.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { ALL_ROUTES, slug, DATE_NO_BANNER } from "./lib/routes.mjs";

const OUT = "qa-screenshots", PORT = 4396;
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ["qa/serve.mjs", String(PORT)], { stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
const browser = await chromium.launch();
const SHOTS = [{ id: "360", w: 360, h: 800 }, { id: "768", w: 768, h: 1000 }, { id: "1440", w: 1440, h: 900 }, { id: "360-menu", w: 360, h: 800, menu: true }];
const label = { "360": "Phone 360", "768": "Tablet 768", "1440": "Desktop 1440", "360-menu": "Phone 360, menu open" };
for (const route of ALL_ROUTES) {
  for (const s of SHOTS) {
    const page = await (await browser.newContext({ viewport: { width: s.w, height: s.h } })).newPage();
    await page.clock.setFixedTime(DATE_NO_BANNER);
    await page.goto(`http://localhost:${PORT}${route}`, { waitUntil: "networkidle" });
    await page.evaluate(async () => { for (const i of document.images) i.loading = "eager"; await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))); await document.fonts.ready; });
    if (s.menu) await page.locator(".nav-toggle").click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${OUT}/${slug(route)}-${s.id}.jpg`, type: "jpeg", quality: 72, fullPage: !s.menu });
    await page.context().close();
  }
  console.log("shot", route);
}
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>tempo-academy: every route</title>
<style>body{font:14px system-ui;margin:16px;background:#eee;color:#111}h1{font-size:20px}h2{font-size:15px;margin:22px 0 6px;font-family:ui-monospace,monospace}
.row{display:grid;grid-template-columns:200px 280px 400px 200px;gap:10px;align-items:start}figure{margin:0;background:#fff;border:1px solid #bbb;padding:4px}figure img{width:100%;display:block}figcaption{font-size:11px;color:#444;padding:2px 0}
.row .menu img{max-height:520px;object-fit:cover;object-position:top}</style><body><h1>tempo-academy: ${ALL_ROUTES.length} routes at 360, 768, 1440, and the menu open at 360</h1>
${ALL_ROUTES.map((r) => `<h2>${r}</h2><div class="row">${SHOTS.map((s) => `<figure class="${s.menu ? "menu" : ""}"><a href="${slug(r)}-${s.id}.jpg"><img loading="lazy" src="${slug(r)}-${s.id}.jpg" alt="${r} at ${label[s.id]}"></a><figcaption>${label[s.id]}</figcaption></figure>`).join("")}</div>`).join("\n")}</body></html>`;
writeFileSync(`${OUT}/index.html`, html);
const pdfPage = await (await browser.newContext()).newPage();
await pdfPage.goto(`http://localhost:${PORT}/`).catch(() => {});
await pdfPage.goto(`file://${process.cwd()}/${OUT}/index.html`, { waitUntil: "load" });
await pdfPage.evaluate(() => document.querySelectorAll("img").forEach((i) => (i.loading = "eager")));
await pdfPage.waitForTimeout(1500);
await pdfPage.pdf({ path: `${OUT}/contact-sheet.pdf`, format: "A3", landscape: true, printBackground: true, margin: { top: "8mm", bottom: "8mm", left: "8mm", right: "8mm" } });
await browser.close();
server.kill();
console.log(`wrote ${OUT}/index.html and ${OUT}/contact-sheet.pdf`);
