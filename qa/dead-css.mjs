// `npm run qa:deadcss`: lists CSS selectors in the built stylesheet that match no element on any route in any tested state
// (desktop, phone, menu open, announcement present, form error). State pseudo-classes (:hover, :focus-visible, ::before...) are
// stripped before matching, so interactive-only rules are never reported. Report only: a human decides what to delete.
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";
import { ALL_ROUTES, DATE_BANNER, DATE_NO_BANNER } from "./lib/routes.mjs";

const PORT = 4397;
const server = spawn(process.execPath, ["qa/serve.mjs", String(PORT)], { stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
const browser = await chromium.launch();
const seen = new Map(); // selector -> matched?
const STATES = [{ w: 1280 }, { w: 390 }, { w: 390, menu: true }, { w: 1280, date: DATE_BANNER }];

for (const st of STATES) {
  for (const route of ALL_ROUTES) {
    const ctx = await browser.newContext({ viewport: { width: st.w, height: 900 } });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(st.date ?? DATE_NO_BANNER);
    await page.goto(`http://localhost:${PORT}${route}`, { waitUntil: "networkidle" });
    if (st.menu) await page.locator(".nav-toggle").click();
    if (route === "/contact" && !st.menu && st.w === 1280) await page.locator("form [type=submit]").first().click().catch(() => {});
    const res = await page.evaluate(() => {
      const STATE = /:(hover|focus|focus-visible|focus-within|active|visited|link|any-link|target|checked|disabled|enabled|placeholder-shown|invalid|valid|user-invalid|user-valid|required|optional|read-only|autofill|open|fullscreen|-webkit-[\w-]+|-moz-[\w-]+)|::?[\w-]+(\([^)]*\))?(?=$|[\s,>+~])/g;
      const out = [];
      const walk = (rules) => { for (const r of rules) {
        if (r.selectorText) for (const part of r.selectorText.split(/,(?![^(]*\))/)) {
          // strip pseudo-elements and the state pseudo-classes, keep structural ones (:not, :has, :is, :nth-child)
          let s = part.trim().replace(/::?(before|after|first-line|first-letter|marker|placeholder|selection|backdrop|-webkit-[\w-]+|-moz-[\w-]+)/g, "")
            .replace(/:(hover|focus-visible|focus-within|focus|active|visited|link|any-link|target|checked|disabled|enabled|placeholder-shown|invalid|valid|user-invalid|user-valid|required|optional|read-only|autofill|open)\b/g, "");
          if (!s) s = "*";
          let hit = false; try { hit = !!document.querySelector(s); } catch { hit = true; /* unparsable here: assume used */ }
          out.push([part.trim(), hit]);
        }
        if (r.cssRules && !(r instanceof CSSKeyframesRule) && !(r instanceof CSSFontFaceRule)) walk(r.cssRules);
      } };
      for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch { /* cross-origin sheet */ } }
      return out;
    });
    for (const [sel, hit] of res) seen.set(sel, (seen.get(sel) ?? false) || hit);
    await ctx.close();
  }
}
await browser.close(); server.kill();
const dead = [...seen].filter(([, hit]) => !hit).map(([s]) => s);
console.log(`${seen.size} selectors checked over ${ALL_ROUTES.length} routes x ${STATES.length} states; ${dead.length} match nothing:`);
for (const d of dead) console.log("  " + d);
