# TEMPO brand reference

Shared by **tempo-academy** and **tempo-aba** ("TEMPO direction", chosen by the clients, based on the reference site
`wjb127.mycafe24.com/tempo/`). Values live in `src/tokens.css`; this file explains how to use them. If the two disagree,
fix this file.

## The surface rule

| Role | Colors |
|---|---|
| Light surfaces: page, section backgrounds, cards, the subpage header and intro band | **page**, **warm-ivory**, **soft-green**. Sections alternate between them. |
| The one dark surface: **hero**, **one brand band per page**, **footer** | **forest**. Nothing else is forest. |
| Text | **ink** on light surfaces. White or ivory on forest. |
| Buttons, links, accents, focus rings (on light surfaces) | **deep-sage** |
| Decoration (borders, dividers, illustration fills) | **sage** |

Deep-sage is never a large surface. Sage is never text, a link or a button fill. `npm run check:contrast` enforces both,
and enforces that forest appears only on `.hero`, `.brand-band` and `.site-footer`.

## The palette

These hex values do not change. A palette change happens by editing `tokens.css` once and copying it to the other site.

| Token | Hex | Allowed use |
|---|---|---|
| `--color-page` | `#FBF8F2` | Page background. Default section background. Subpage header (at 94%, see Header). |
| `--color-ink` | `#26302D` | Body text and headings on light surfaces. |
| `--color-warm-ivory` | `#F5EDE0` | Alternate sections, the subpage intro band, the announcement bar, the mobile menu panel, footer text. |
| `--color-soft-green` | `#DCE9DF` | Alternate sections. |
| `--color-forest` | `#23413B` | Dark anchor: hero tint base, brand band, footer. |
| `--color-deep-sage` | `#3F6B63` | Button fills (white text), links, eyebrow labels, section numbers, icons, focus rings on light surfaces. |
| `--color-sage` | `#568B82` | **Decoration only**: borders, dividers, illustration fills. White on it is about 3.9:1, so never behind text. |

Neutrals and status that sit outside the palette:

| Token | Hex | Use |
|---|---|---|
| `--color-white` | `#FFFFFF` | Text on filled buttons; text on forest. |
| `--color-deep-sage-dark` | `#335750` | Hover for deep-sage fills and links. Darker than deep-sage, never lighter. |
| `--color-gray-muted` | `#5A5A5A` | Secondary text. The lightest gray allowed on light surfaces. |
| `--color-error` | `#B3261E` | Errors, always with a warning icon and message text. |

## Alias mapping

Components use the aliases, never the palette tokens directly. `npm run check:contrast` fails if any alias drifts from this table.

| Alias | Maps to | Notes |
|---|---|---|
| `--color-text`, `--color-heading` | ink | |
| `--color-text-muted` | gray-muted | Secondary text |
| `--color-link`, `--color-accent`, `--color-primary`, `--color-focus`, `--color-input-border` | deep-sage | Accent = eyebrow labels, section numbers, icons |
| `--color-success` | deep-sage | Pair with an icon or text, not color alone |
| `--color-link-hover`, `--color-primary-hover` | deep-sage-dark | |
| `--color-on-primary` | white | Text on a button fill |
| `--color-surface` | page | Default section and page background |
| `--color-surface-alt` | warm-ivory | Alternate section, intro band |
| `--color-surface-green` | soft-green | Alternate section |
| `--color-surface-dark` | forest | Hero, brand band, footer only |
| `--color-card` | page | Cards on ivory and soft-green sections. On page-colored sections cards are ivory; `--card-bg` in `index.css` switches per section. |
| `--color-on-dark` | white | Hero and band headings, header links over the hero |
| `--color-on-dark-warm` | warm-ivory | Footer text, band text |
| `--color-focus-on-dark` | warm-ivory | Focus ring on forest and over the hero |
| `--color-edge-on-dark` | warm-ivory | 1px edge that keeps a deep-sage button visible on forest |
| `--color-error` | `#B3261E` | Error status |

Decoration helpers (`--color-hairline`, `--color-hairline-faint`, `--color-hairline-on-dark`, `--color-divider-sage`,
`--color-header-bg`, `--shadow-*`) are built with `color-mix()` and never carry text.

## Fonts

Self-hosted through npm (`@fontsource*`), imported in `src/main.tsx`. **No Google Fonts or any other CDN**: the CSP
(`netlify.toml`) allows `font-src 'self'` only, and the check fails if a CDN reference appears in `index.html`,
`netlify.toml` or the CSS. `vite.config.ts` sets `build.assetsInlineLimit: 0` so fonts are emitted as files, never `data:` URLs.

| Use | Font |
|---|---|
| Headings | **Cormorant Garamond**, regular (400) weight. Italic for eyebrow labels. |
| Korean headings (fallback) | **Gowun Batang** |
| Body | **Pretendard Variable** (`dynamic-subset.css`, so browsers fetch only the glyph ranges a page uses) |

While a font loads (`font-display: swap`) the page shows a **metric-matched fallback** ("Pretendard Fallback" = Arial, "Cormorant Fallback" =
Times New Roman, regular and italic), declared in `index.css` with `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override`
measured from the font files, so the swap moves nothing (CLS is under 0.02 on every route; `npm run qa` checks it). The two files every page
needs first (Pretendard's Latin subset and Cormorant regular) are `<link rel="preload">`ed into each prerendered page by
`scripts/prerender.mjs`, which finds their hashed names in the built CSS and fails the build if it cannot.

Heading scale (desktop, scaling down on mobile with `clamp()`):

| Element | Desktop | Mobile floor |
|---|---|---|
| Home hero `h1` | about 76px | 44px |
| Subpage `h1` | about 64px | 40px |
| Section `h2` | 44 to 48px | 32px |
| Card `h3` | 26px | 22px |

## Header and layout tokens

Layout tokens live in the **site-specific block** of `tokens.css` (they are not part of the palette shared with tempo-aba), all in `rem`:
`--header-min-height` (4.25rem, 5.25rem from 48em), `--header-height`, `--callbar-height`, `--space-1` to `--space-5`, `--hero-gap`, `--tap-min` (44px).
`--header-height` and `--callbar-height` are **measured**: `Header.tsx` and `CallBar.tsx` publish the real heights with a `ResizeObserver`, starting from
the static values, so a wrapped wordmark or a larger font can never make the header cover content. The hero's `padding-top` is `--header-height`, its
first text starts `--hero-gap` below that, and `html` has `scroll-padding-top: header height + space` and `scroll-padding-bottom: call bar height + space`
so anchors and keyboard focus are never hidden behind the sticky header or the call bar (WCAG 2.4.11).

The wordmark never wraps: its font size is `clamp(.8rem, (100cqw - 9.3rem) / 12.9, 1.3rem)` against the header's width, which fits the full name, the logo
mark and the Menu button on one line from 320px up (13.3px at 320, 1.3rem from about 410px). Only when text is scaled up so far that this formula would fall
below its floor (a phone with a large default font) may it wrap. The header collapses to the Menu button by a **container query in rem**
(`@container site-header (max-width: 66.25rem)`), so it also collapses when the reader's text is larger. On short viewports (under 30em tall: landscape
phones, 400% zoom) the sticky header and fixed call bar scroll with the page.

- **Home**: transparent, absolutely positioned over the hero photo, **white** nav links, outlined contact button (white edge).
- **Inner pages**: sticky, `--color-header-bg` (page at 94%) with an 8px backdrop blur, **ink** nav links at 15px, a 1px bottom
  border at 16% ink, and an outlined contact button (deep-sage border and text).
- **Mobile menu open**: the header and panel become solid **warm-ivory** with ink text, on every page including Home. Links are
  divided by hairlines. Tab and Shift+Tab cycle inside the header while it is open, Escape closes it and returns focus to the Menu button,
  and the button carries `aria-expanded` and `aria-controls`.

## Page rhythm

- Section backgrounds alternate **page, warm-ivory, soft-green**. Never two adjacent sections the same.
- Section padding is about 80px on mobile and 144px on desktop (`clamp(5rem, 3rem + 7vw, 9rem)`).
- Numbered section labels (`SectionLabel`: "01 Our approach") sit above section titles in small tracked text, deep-sage.
- Subpages start with `PageIntro`: warm-ivory band, breadcrumb, a small italic Cormorant eyebrow in deep-sage, then the `h1`.
- A page ends with at most one `BrandBand` (forest, white heading, ivory text, one button), then the footer.
- Hairlines and dividers are 1px at low opacity (`--color-hairline*`). Cards and inputs have radius 0.

## Buttons

- **Primary**: deep-sage fill, white text, **radius 0**, hover `#335750`.
- **Secondary**: 1px deep-sage border and text on a transparent fill; on hover it fills with deep-sage and text turns white.
- On forest (hero, brand band) buttons get a 1px ivory edge so a deep-sage fill stays visible; the secondary button there is white-outlined.
- Never a sage fill. Never a rounded button.

## Footer

- **Forest** with ivory text. Headings in the footer are `h2` (Cormorant, ivory).
- **Every footer text color must be white at 82% opacity or brighter, with no extra `opacity` or dimming on labels.**
  The check fails on any footer color under 4.5:1 against forest, on any `opacity` in a footer rule, and on any color dimmer
  than white at 82% (`#D7DDDC`).

## Hero overlay

Text sits on a photo in the hero, so the overlay is part of the contract (`--overlay-hero` in `tokens.css`): a forest tint,
top to bottom, at 82 / 74 / 76 / 86 / 92 percent. White text on forest at 74% over a pure-white pixel is 5.11:1, so body text
(4.5:1) and large text (3:1) pass at every point of any photo. The check parses the stops, tests the worst-case white pixel, and
samples the real hero photo (about 304,000 points, worst case 5.24:1). Tune the percentages, never the color or the minimum.

The announcement (closure) bar renders inside the hero, directly under the header and above the hero text, on Home; on inner
pages it is the first thing in `<main>`. Either way it is a labeled region (`aria-label="Schedule announcement"`), ivory with deep-sage text.

## Focus rules

- On light surfaces: **2px solid deep-sage outline, 2px offset**, one global `:focus-visible` rule.
- On forest, and in the header while it is transparent over the hero: **2px ivory** (`--color-focus-on-dark`). The override is
  scoped to `.hero`, `.brand-band`, `.site-footer` and `.site-header--hero:not(.is-open)`.
- Never remove an outline without replacing it.

## Errors and success

- **Error** is `#B3261E` (6.2:1 on page, 5.6:1 on ivory, 5.2:1 on soft-green). Color is never the only cue: an error is a
  **warning icon (⚠) plus message text**, and the field gets `aria-invalid="true"`.
- **Success** is an alias of deep-sage (`--color-success`). Pair it with an icon or text.

## Contrast rules

- Normal text: **4.5:1** minimum. Large text and non-text UI (focus rings, input borders, button edges): **3:1**.
- Deep-sage on soft-green is 4.80:1, the tightest text pair: do not use anything lighter than deep-sage for text there, and do not
  make muted text lighter than `#5A5A5A`.
- No raw colors (`#hex`, `rgb()`, `hsl()`) outside `src/tokens.css`. Two files cannot read CSS variables and repeat the page
  color: `index.html` (`<meta name="theme-color">`) and `public/site.webmanifest` (`theme_color`, `background_color`). The check keeps them equal to `--color-surface`.

Key ratios (WCAG 2.x):

| Pair | Ratio |
|---|---|
| ink on page / ivory / soft-green | 12.84 / 11.71 / 10.86 |
| muted `#5A5A5A` on page / ivory / soft-green | 6.51 / 5.94 / 5.51 |
| deep-sage on page / ivory / soft-green | 5.67 / 5.17 / 4.80 |
| white on deep-sage (button) / on hover `#335750` | 6.01 / 8.02 |
| white / ivory on forest | 11.11 / 9.56 |
| error `#B3261E` on page / ivory / soft-green | 6.17 / 5.63 / 5.22 |

## Running the checks

```
npm run check:contrast
```

Exits non-zero on any failure. It checks:

1. **The contract**: the seven palette hex values, every alias above, the marked site-specific block, `#335750` and `#B3261E`.
2. **Listed pairs** on page, ivory, soft-green and forest, plus button pairs.
3. **A scan of `src/index.css`**: every rule that sets both `color` and a `background` is resolved and checked.
4. **Footer**: every footer color against forest, no `opacity`, nothing dimmer than white at 82%.
5. **Hero overlay**: the stops, a worst-case pixel, and the real photo.
6. **Guard rails**: no sage text or button fill; forest only on hero, brand band and footer; deep-sage fills only on buttons;
   buttons are square; global and on-dark focus rings intact; fonts imported and no CDN references; no raw colors outside
   `tokens.css`; `theme-color` and the manifest match the tokens.

Also run before a PR that touches layout or color: `npm run build`, and axe on every route at 1280 and 390 wide (including the
mobile menu open). The check script does not replace axe: axe cannot compute contrast for text over a photo, which is why the
overlay check samples the photo itself.

## The QA suite (`npm run qa` and friends)

Playwright tests in `qa/tests/`, run against `qa/serve.mjs`, a static server that behaves like Netlify (headers from `netlify.toml` including the real
CSP, brotli, true 404 for unknown paths). Every route in `public/sitemap.xml` plus `/thanks` and a 404 path is covered.

| Command | What it does |
|---|---|
| `npm run qa` | Builds, then runs every spec below. `QA_BROWSERS=chromium` limits it to Chromium. |
| `npm run qa:report` | Results table by spec and browser, and the triage of axe's "needs review" items. |
| `npm run qa:lighthouse` | Lighthouse (mobile, simulated slow 4G) on every route. Fails under Performance 90, Accessibility / Best Practices / SEO 100. |
| `npm run qa:screenshots` | Every route at 360, 768 and 1440 plus the menu open at 360, into `qa-screenshots/`, with a contact sheet (`index.html`, `contact-sheet.pdf`). |
| `npm run check:content` | Renders production and this build, diffs visible text and image alt text per route, fails on anything not in `qa/content-allowlist.json`. |
| `npm run check:contrast` | Tokens, pairs, footer, overlay, and the **rendered pixels** behind every line of text that sits on a photo. |

Specs: `layout` (no horizontal scroll, nothing wider than the viewport, no overlap between the header and the first content or between any two text
lines, no clipped text, 44px touch targets, CLS under 0.02; at 13 widths including 667x375 landscape, with text zoom 200%, 24px root font, the WCAG 1.4.12
text-spacing override, web fonts blocked, the announcement present, and 400% reflow), `states` (menu open at every width, announcement present/absent,
hover and focus styles, the contact form's error state), `keyboard`, `axe` (14 states per route, including WCAG 2.2 AA and best-practice rules),
`structure` (headings, landmarks, titles, link text, alt text, new-tab links, motion, forced-colors, prefers-contrast, color-scheme) and `site`
(console, network, links, headers, 404, robots/sitemap). Exceptions are in `qa/allowlist.mjs`, each with the reason; do not add one to get a run green.

## Keeping the sites in sync

`src/tokens.css` must stay **identical across tempo-academy and tempo-aba** above the `SITE-SPECIFIC` marker. Copy it
verbatim between repos and compare before merging:

```
diff <(sed '/SITE-SPECIFIC:/,$d' src/tokens.css) <(sed '/SITE-SPECIFIC:/,$d' /path/to/other-site/src/tokens.css)
```

No output means the shared part matches. Anything one site needs on its own goes in the **marked block at the bottom of the file**
(between `SITE-SPECIFIC: <site>` and `END SITE-SPECIFIC`). That block may add tokens but must never redefine a palette token or an alias.

**tempo-aba status**: tempo-aba is a Tailwind project with no `tokens.css` yet. To adopt this direction it needs the file copied in,
imported before its own CSS, the Tailwind theme pointed at these variables, the same three font packages and CSP change, and the
check script ported. Until then the two sites share this file's definition of the brand, not its implementation.
