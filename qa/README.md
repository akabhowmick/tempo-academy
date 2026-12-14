# QA suite

Everything here runs against the **built** site (`dist/`), served by `qa/serve.mjs`, which mimics Netlify: the headers from `netlify.toml`
(including the real CSP), brotli/gzip, clean URLs, and a real 404 status for unknown paths.

```
npm run qa                  # build, then every Playwright spec in qa/tests (Chromium + WebKit)
QA_BROWSERS=chromium npm run qa   # one browser only (use this if WebKit cannot launch on your machine)
npm run qa:report           # table of results by spec/browser + triage of axe "needs review" items
npm run qa:lighthouse       # Lighthouse, mobile, every route; fails under Perf 90 / A11y 100 / BP 100 / SEO 100
npm run qa:screenshots      # qa-screenshots/: every route at 360/768/1440 + menu-open 360, index.html, contact-sheet.pdf
npm run check:content       # production vs this build: visible text + image alt per route; fails on any unapproved difference
npm run check:contrast      # tokens, pairs, footer, overlay, and the rendered pixels behind text over photos
```

## Layout of the suite

| File | Covers |
|---|---|
| `qa/lib/routes.mjs` | The route list (from `public/sitemap.xml` + `/thanks` + a 404 path) and the two fixed dates (announcement present / absent) |
| `qa/lib/probe.mjs` | The measurements: horizontal scroll, over-wide elements, overlaps, clipped text, hit areas, header-vs-content |
| `qa/lib/modes.mjs` | Text zoom 200%, root font 24px, WCAG 1.4.12 text spacing, 400% reflow at 320 |
| `qa/allowlist.mjs` | The only documented exceptions, each with a reason. **Do not add one to get a run green.** |
| `qa/tests/layout.spec.mjs` | 13 widths x every route x every mode, plus CLS on load |
| `qa/tests/states.spec.mjs` | Menu open/closed (incl. 320), announcement present/absent, hover and focus styles, form errors |
| `qa/tests/keyboard.spec.mjs` | Skip link, focus order, focus visible at 3:1, menu aria + Escape + focus trap, nothing unreachable |
| `qa/tests/axe.spec.mjs` | axe-core (WCAG 2.2 AA + best practices), 14 states per route. The CSP is bypassed in this spec only (axe must inject a script); `site.spec` loads every page under the real CSP |
| `qa/tests/structure.spec.mjs` | h1/heading order, landmarks, titles, link text, alt text, form labels + `aria-describedby`, motion, forced-colors, prefers-contrast, new-tab links, colour-only information |
| `qa/tests/site.spec.mjs` | Console clean, no failed requests, internal/external links, anchors, security headers, 404, robots/sitemap/canonical |
| `qa/check-content.mjs` + `qa/content-allowlist.json` | Content parity. The allowlist ships **empty**; entries are added only for differences a person approved |

## Known limits

* Forced-colors state in `axe.spec.mjs`: axe-core reports author colours instead of the system colours Chromium paints, so `color-contrast` is
  replaced in that one state by a check of the painted computed colours (see the comment in the spec).
* The suite cannot replace a real device, a screen reader, or Windows High Contrast. See the PR for the list of things a person must check.
