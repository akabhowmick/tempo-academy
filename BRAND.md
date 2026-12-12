# TEMPO brand reference

Shared by **tempo-academy**, **tempo-aba** and **Tempo Core**. Palette D ("lighter sage"), approved by the client.
The source of truth for values is `src/tokens.css`; this file explains how to use it. If the two disagree, fix this file.

## The surface rule

| Role | Colors |
|---|---|
| Large surfaces (page, sections, cards, header, footer, announcement bar) | **soft-green** and **warm-ivory** |
| Text, buttons, links, icons | **deep-sage** (and body gray for body text) |
| Decoration (borders, dividers, illustration fills) | **sage** |

Deep-sage is never a large surface. No surface in the system is dark, which is why there are no inverted
button styles and why the focus ring is the same everywhere.

## The five tokens

These hex values do not change. Palette changes happen only by remapping the aliases below.

| Token | Hex | Allowed use |
|---|---|---|
| `--color-sage` | `#568B82` | Decoration only: borders, dividers, illustration fills. **Never text, never a link, never a button fill** (white on it is about 3.9:1). |
| `--color-deep-sage` | `#3F6B63` | Headings, links, icons, button fills (with white text), focus rings, success status. |
| `--color-soft-green` | `#DCE9DF` | Page and section background. The dominant surface. |
| `--color-warm-ivory` | `#F5EDE0` | Cards, header, footer, announcement bar, form fields, the mobile call bar. |
| `--color-dark-gray` | `#444444` | Body text. |

Neutrals and status colors that sit outside the five tokens:

| Token | Hex | Use |
|---|---|---|
| `--color-white` | `#FFFFFF` | Text on filled buttons only. |
| `--color-deep-sage-dark` | `#335750` | Hover for deep-sage buttons and links. Darker than deep-sage, never lighter. |
| `--color-gray-muted` | `#5A5A5A` | Muted text. The lightest gray allowed on ivory or soft-green. |
| `--color-error` | `#B3261E` | Errors. See below. |

## Alias mapping

Components use the aliases, never the base tokens directly. `npm run check:contrast` fails if any alias drifts from this table.

| Alias | Maps to | Notes |
|---|---|---|
| `--color-surface` | soft-green | Page and section background |
| `--color-surface-alt` | soft-green | Same as `surface` in this palette. Kept so the alias set is identical across sites. |
| `--color-card` | warm-ivory | Cards, header, footer, announcement bar, form fields |
| `--color-text` | dark-gray | Body text |
| `--color-text-muted` | gray-muted | Secondary text |
| `--color-heading` | deep-sage | Headings, icons |
| `--color-link` | deep-sage | Links |
| `--color-link-hover` | deep-sage-dark | |
| `--color-primary` | deep-sage | Button fill |
| `--color-primary-hover` | deep-sage-dark | Button hover |
| `--color-on-primary` | white | Text on a button fill |
| `--color-focus` | deep-sage | Focus ring |
| `--color-input-border` | deep-sage | Form field border |
| `--color-success` | deep-sage | Success status |
| `--color-error` | `#B3261E` | Error status |
| `--color-focus-on-dark` | warm-ivory | Exception only, see Focus |
| `--color-on-dark`, `-soft`, `-heading` | white, soft-green, warm-ivory | Exception only: text on a deep-sage surface |

Decoration helpers (`--color-divider`, `--color-divider-faint`, `--color-header-bg`, `--shadow*`) are built from sage,
warm-ivory and deep-sage with `color-mix()`. They never carry text.

## Components

- **Announcement bar**: warm-ivory with deep-sage text, a labeled region (`aria-label`), full width, not dismissible.
- **Header and footer**: warm-ivory. The footer has a 1px solid sage top border.
- **Cards**: warm-ivory on the soft-green page.
- **Primary button**: deep-sage fill, white text, hover `#335750`.
- **Secondary button**: deep-sage 2px border and text on a warm-ivory fill.
- **Links**: deep-sage. Links inside running text and in the footer are underlined at rest.
- **Body text** `#444444`, **muted text** `#5A5A5A`.

## Focus rules

- Every focusable element gets a **2px solid deep-sage outline with a 2px offset**. One global `:focus-visible` rule; do not override it per component.
- Because no surface is dark, there is no second focus color.
- **If a deep-sage surface is ever added** (it should not be), use `--color-focus-on-dark` (warm-ivory) for the ring on that surface, and its on-dark text tokens. The contrast check currently fails if the stylesheet uses them, so adding one is a deliberate decision: update this file and the check together.
- Never remove an outline without replacing it.

## Errors and success

- **Error** is `#B3261E` (6.5:1 on white, 5.6:1 on ivory, 5.2:1 on soft-green). Color is never the only cue: an error is always a **warning icon (⚠) plus message text**, and the field gets `aria-invalid="true"`.
- **Success** is an alias of deep-sage (`--color-success`). Pair it with an icon or text, not color alone.

## Contrast rules

- Normal text: **4.5:1** minimum. Large text and non-text UI (focus rings, input borders, button edges): **3:1**.
- Sage is never text, a link or a button fill. Deep-sage on soft-green is 4.80:1, the tightest text pair, so do not use anything lighter than deep-sage for text on soft-green, and do not make muted text lighter than `#5A5A5A`.
- No raw colors (`#hex`, `rgb()`, `hsl()`) outside `src/tokens.css`. Two files cannot read CSS variables and repeat hex values: `index.html` (`<meta name="theme-color">`, warm-ivory) and `public/site.webmanifest` (`theme_color` warm-ivory, `background_color` soft-green). The check keeps them in sync.

Key ratios (WCAG 2.x):

| Pair | Ratio |
|---|---|
| body `#444444` on soft-green / ivory | 7.78 / 8.38 |
| muted `#5A5A5A` on soft-green / ivory | 5.51 / 5.94 |
| deep-sage on soft-green / ivory | 4.80 / 5.17 |
| white on deep-sage (button) / on hover `#335750` | 6.01 / 8.02 |
| error `#B3261E` on soft-green / ivory | 5.22 / 5.63 |

## Running the contrast check

```
npm run check:contrast
```

It exits non-zero on any failure. It checks:

1. **The contract**: the five base hex values, every alias in the table above, and the marked site-specific block in `tokens.css`.
2. **Listed pairs**: text and non-text pairs by role, on every surface.
3. **A scan of `src/index.css`**: every rule that sets both `color` and a `background` is resolved and checked, so a new pairing cannot slip in unlisted.
4. **Guard rails**: sage never used as text or a button fill; deep-sage never used as a surface (buttons and small badges excepted); no on-dark or inverted styles; the global focus ring is intact; no raw colors outside `tokens.css`; `theme-color` and the manifest match the tokens.

Run it before every PR that touches colors. Add a pair to the script when you add a new text-on-surface combination.

## Keeping the sites in sync

`src/tokens.css` must stay **identical across tempo-academy, tempo-aba and Tempo Core**. Copy it verbatim between repos and compare before merging:

```
diff <(sed '/SITE-SPECIFIC:/,$d' src/tokens.css) <(sed '/SITE-SPECIFIC:/,$d' /path/to/other-site/src/tokens.css)
```

No output means the shared part matches. Anything one site needs on its own goes in the **marked block at the bottom of the file**
(between `SITE-SPECIFIC: <site>` and `END SITE-SPECIFIC`). That block may add tokens but must never redefine a base token or an alias.
Changes to the shared part are made once, copied to the other two sites in the same week, and recorded here.
