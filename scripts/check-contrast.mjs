// Contrast check for the TEMPO brand tokens. Run: npm run check:contrast
// Rules: BRAND.md. Exits 1 on any failure.
//
// WCAG AA: 4.5:1 for normal text, 3:1 for large text and for UI parts (focus rings, input and button edges).
// Layers:
//   0. The contract: the seven palette hex values, every semantic alias, the marked SITE-SPECIFIC block.
//   1. PAIRS: the text/background pairs the site uses, written out by role, on every surface.
//   2. A scan of src/index.css: every rule that sets both `color` and a solid `background` is resolved
//      and checked, so a new pairing cannot slip in unlisted.
//   3. The footer: every text color under .site-footer is checked against forest (4.5:1), must be at
//      least as bright as white at 82% opacity, and must not use opacity.
//   4. The hero photo overlay: white text sits on a photo there, so the overlay stops in tokens.css are
//      read and applied to (a) the worst possible photo pixel, pure white, and (b) every pixel of the
//      real hero photo at several crops. White text must stay at 4.5:1 at every point.
//   4b. Rendered pixels (scripts/contrast-pixels.mjs): every line of text that has a photo behind it, on every route,
//      at every tested width, measured against the real rendered pixels (worst pixel wins). Needs dist/.
//   5. Guard rails: sage is never text or a button fill; forest only on the hero, brand band and footer;
//      deep-sage fills only on buttons; square buttons; self-hosted fonts; the focus ring; no raw colors
//      outside tokens.css; theme-color and the manifest follow the tokens.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (p) => readFileSync(join(ROOT, p), "utf8");

// ---- tokens: --name: #hex | var(--other) | anything else (alpha mixes, gradients) ----
const tokensCss = read("src/tokens.css");
const raw = {};
for (const m of tokensCss.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) raw[m[1]] = m[2].trim();
function resolve(name, seen = new Set()) {
  if (seen.has(name)) throw new Error(`Token cycle at ${name}`);
  seen.add(name);
  const v = raw[name];
  if (v === undefined) throw new Error(`Unknown token ${name}`);
  const alias = v.match(/^var\((--[\w-]+)\)$/);
  if (alias) return resolve(alias[1], seen);
  return /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : null; // null = alpha mix / gradient, not a solid color
}

// ---- WCAG math ----
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lumRGB = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const lum = (hex) => lumRGB(rgb(hex));
const ratioL = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const ratio = (a, b) => ratioL(lum(a), lum(b));

const results = [];
let failed = 0;
function check(label, fgTok, bgTok, need = 4.5) {
  const fg = resolve(fgTok), bg = resolve(bgTok);
  if (!fg || !bg) return;
  const r = ratio(fg, bg);
  const ok = r >= need;
  if (!ok) failed++;
  results.push({ label, fg: `${fgTok} ${fg}`, bg: `${bgTok} ${bg}`, r, need, ok });
}
function checkValue(label, r, need, note = "") {
  const ok = r >= need;
  if (!ok) failed++;
  results.push({ label, fg: note, bg: "", r, need, ok });
}

// ---- 0. The contract ----
const contract = [];
const BASE = {
  "--color-page": "#FBF8F2",
  "--color-ink": "#26302D",
  "--color-warm-ivory": "#F5EDE0",
  "--color-soft-green": "#DCE9DF",
  "--color-forest": "#23413B",
  "--color-deep-sage": "#3F6B63",
  "--color-sage": "#568B82",
};
for (const [t, hex] of Object.entries(BASE)) if (resolve(t) !== hex) contract.push(`palette token ${t} is ${resolve(t)}, must stay ${hex}`);
// Alias -> the palette/neutral token it must resolve to (BRAND.md, "Alias mapping").
const ALIASES = {
  "--color-text": "--color-ink",
  "--color-text-muted": "--color-gray-muted",
  "--color-heading": "--color-ink",
  "--color-link": "--color-deep-sage",
  "--color-link-hover": "--color-deep-sage-dark",
  "--color-accent": "--color-deep-sage",
  "--color-primary": "--color-deep-sage",
  "--color-primary-hover": "--color-deep-sage-dark",
  "--color-on-primary": "--color-white",
  "--color-surface": "--color-page",
  "--color-surface-alt": "--color-warm-ivory",
  "--color-surface-green": "--color-soft-green",
  "--color-surface-dark": "--color-forest",
  "--color-card": "--color-page",
  "--color-focus": "--color-deep-sage",
  "--color-success": "--color-deep-sage",
  "--color-input-border": "--color-deep-sage",
  "--color-on-dark": "--color-white",
  "--color-on-dark-warm": "--color-warm-ivory",
  "--color-focus-on-dark": "--color-warm-ivory",
  "--color-edge-on-dark": "--color-warm-ivory",
};
for (const [alias, base] of Object.entries(ALIASES)) {
  if (resolve(alias) !== resolve(base)) contract.push(`${alias} is ${resolve(alias)}, must map to ${base} (${resolve(base)})`);
}
if (resolve("--color-deep-sage-dark") !== "#335750") contract.push("--color-deep-sage-dark must stay #335750 (hover)");
if (resolve("--color-error") !== "#B3261E") contract.push("--color-error must stay #B3261E");
if (!/SITE-SPECIFIC: [\w-]+/.test(tokensCss) || !/END SITE-SPECIFIC/.test(tokensCss)) {
  contract.push("tokens.css lost its marked SITE-SPECIFIC block at the bottom (BRAND.md)");
} else {
  const tail = tokensCss.slice(tokensCss.indexOf("SITE-SPECIFIC:"));
  if (/--color-(page|ink|warm-ivory|soft-green|forest|deep-sage|sage)\s*:/.test(tail)) contract.push("a palette token is redefined in the SITE-SPECIFIC block");
}

// ---- 1. Pairs in use ----
const LIGHT = ["--color-surface", "--color-surface-alt", "--color-surface-green"]; // page, warm-ivory, soft-green
for (const s of LIGHT) {
  check(`body text on ${s}`, "--color-text", s);
  check(`muted text on ${s}`, "--color-text-muted", s);
  check(`heading on ${s}`, "--color-heading", s);
  check(`link on ${s}`, "--color-link", s);
  check(`link hover on ${s}`, "--color-link-hover", s);
  check(`accent (eyebrow, section number, icon) on ${s}`, "--color-accent", s);
  check(`error text on ${s}`, "--color-error", s);
  check(`success text on ${s}`, "--color-success", s);
  check(`focus ring on ${s} (non-text)`, "--color-focus", s, 3);
  check(`input border on ${s} (non-text)`, "--color-input-border", s, 3);
  check(`secondary button text and edge on ${s}`, "--color-primary", s);
  check(`primary button edge on ${s} (non-text)`, "--color-primary", s, 3);
}
check("announcement bar: deep-sage text on warm-ivory", "--color-accent", "--color-surface-alt");
check("announcement bar: muted breadcrumb on warm-ivory", "--color-text-muted", "--color-surface-alt");
check("header: ink nav links on page", "--color-text", "--color-surface");
check("header: outlined contact button on page", "--color-link", "--color-surface");
check("mobile menu: ink links on warm-ivory", "--color-text", "--color-surface-alt");
check("form field: text on page", "--color-text", "--color-surface");
check("primary button: white on fill", "--color-on-primary", "--color-primary");
check("primary button hover", "--color-on-primary", "--color-primary-hover");
check("secondary button hover: white on deep-sage", "--color-on-primary", "--color-primary");
// Forest surfaces (hero, brand band, footer)
check("on forest: white text", "--color-on-dark", "--color-surface-dark");
check("on forest: ivory text", "--color-on-dark-warm", "--color-surface-dark");
check("on forest: focus ring (non-text)", "--color-focus-on-dark", "--color-surface-dark", 3);
check("on forest: button edge (non-text)", "--color-edge-on-dark", "--color-surface-dark", 3);
check("on forest: white outline button edge (non-text)", "--color-on-dark", "--color-surface-dark", 3);
check("on forest: outline button hover, forest text on white", "--color-surface-dark", "--color-on-dark");
check("on forest: white text on deep-sage button", "--color-on-primary", "--color-primary");
check("on forest: deep-sage button hover", "--color-on-primary", "--color-primary-hover");

// ---- 2. Scan index.css rules that set color + background ----
const css = read("src/index.css").replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
let scanned = 0;
// --card-bg is set per section (ivory on page-colored sections, page-colored on ivory and green ones):
// a card is checked against every value it can take.
const CONTEXT = {};
for (const m of css.matchAll(/(--card-bg)\s*:\s*var\((--[\w-]+)\)/g)) (CONTEXT[m[1]] ??= new Set()).add(m[2]);
for (const [, selector, body] of rules) {
  const fgM = body.match(/(?:^|;)\s*color\s*:\s*var\((--[\w-]+)\)/);
  const bgM = body.match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/g);
  if (!fgM || !bgM) continue;
  const bgs = [...bgM.join(";").matchAll(/var\((--[\w-]+)\)/g)].flatMap((m) => (CONTEXT[m[1]] ? [...CONTEXT[m[1]]] : [m[1]]));
  for (const bg of bgs) {
    scanned++;
    check(`[scan] ${selector.trim().replace(/\s+/g, " ")}`, fgM[1], bg);
  }
}

// ---- 3. Footer: every text color against forest ----
// Every rule scoped to the footer (.site-footer ..., .fineprint, .footer-note, .values) that sets `color`.
const FOOTER_SEL = /(\.site-footer|\.fineprint|\.footer-note|\.values)\b/;
const forest = resolve("--color-surface-dark");
const forestRGB = rgb(forest);
const white82 = rgb("#FFFFFF").map((c, i) => Math.round(0.82 * c + 0.18 * forestRGB[i])); // white at 82% over forest
const floorL = lumRGB(white82);
let footerColors = 0;
const footerProblems = [];
for (const [, selector, body] of rules) {
  if (!FOOTER_SEL.test(selector)) continue;
  if (/(?:^|;)\s*opacity\s*:/.test(body)) footerProblems.push(`${selector.trim()} uses opacity: footer text must not be dimmed`);
  const m = body.match(/(?:^|;)\s*color\s*:\s*([^;]+)/);
  if (!m) continue;
  footerColors++;
  const v = m[1].trim();
  const tok = v.match(/^var\((--[\w-]+)\)$/)?.[1];
  const hex = tok ? resolve(tok) : null;
  if (!hex) { footerProblems.push(`${selector.trim()} color "${v}" is not a solid palette token`); continue; }
  const r = ratio(hex, forest);
  results.push({ label: `[footer] ${selector.trim().replace(/\s+/g, " ")}`, fg: `${tok} ${hex}`, bg: `forest ${forest}`, r, need: 4.5, ok: r >= 4.5 });
  if (r < 4.5) failed++;
  if (lum(hex) < floorL) footerProblems.push(`${selector.trim()} color ${hex} is dimmer than white at 82% (${white82.map((c) => c.toString(16).padStart(2, "0")).join("")} over forest)`);
}
if (!footerColors) footerProblems.push("found no footer color rules to check");

// ---- 4. Hero photo overlay ----
// --overlay-hero: forest tint, stops like `color-mix(in srgb,var(--color-forest) 82%,transparent) 0%`.
const overlay = [];
const ov = raw["--overlay-hero"] ?? "";
for (const m of ov.matchAll(/color-mix\(in srgb,var\((--[\w-]+)\)\s*([\d.]+)%,transparent\)\s*([\d.]+)%/g)) {
  overlay.push({ tok: m[1], a: +m[2] / 100, at: +m[3] / 100 });
}
const overlayProblems = [];
if (overlay.length < 2) overlayProblems.push("could not read --overlay-hero stops from tokens.css");
else {
  if (!overlay.every((s) => s.tok === "--color-surface-dark" || s.tok === "--color-forest")) overlayProblems.push("--overlay-hero must tint with forest only");
  const tint = rgb(forest);
  const textRGB = rgb(resolve("--color-on-dark")); // hero and header text over the photo is white
  const textL = lumRGB(textRGB);
  const blend = (a, px) => px.map((c, i) => a * tint[i] + (1 - a) * c); // sRGB blend, as the browser composites
  const alphaAt = (t) => { // linear between stops
    const s = [...overlay].sort((x, y) => x.at - y.at);
    if (t <= s[0].at) return s[0].a;
    for (let i = 1; i < s.length; i++) if (t <= s[i].at) return s[i - 1].a + ((s[i].a - s[i - 1].a) * (t - s[i - 1].at)) / (s[i].at - s[i - 1].at);
    return s.at(-1).a;
  };
  // (a) worst possible pixel: pure white. Holds for any photo, any crop, any viewport.
  const minA = Math.min(...overlay.map((s) => s.a));
  const worstWhite = ratioL(textL, lumRGB(blend(minA, [255, 255, 255])));
  checkValue(`hero overlay: white text over a pure-white photo pixel, weakest stop (${Math.round(minA * 100)}%)`, worstWhite, 4.5, "worst case, any photo");
  // (b) every pixel of the real photo, at several hero crops (object-fit: cover, object-position from index.css).
  const heroFile = read("src/pages/Home.tsx").match(/className="hero-photo"\s+\{\.\.\.photo\("([^"]+)"/)?.[1];
  const imgRel = heroFile && `assets/${heroFile}`;
  const pos = css.match(/\.hero-photo\{[^}]*object-position:\s*([\d.]+%|\w+)\s+([\d.]+)%/);
  const px = pos && pos[1] === "center" ? 0.5 : pos ? parseFloat(pos[1]) / 100 : 0.5;
  const py = pos ? parseFloat(pos[2]) / 100 : 0.5;
  if (!imgRel || !existsSync(join(ROOT, "public", imgRel))) overlayProblems.push("could not find the hero photo referenced in Home.tsx");
  else {
    let sharp;
    try { sharp = (await import("sharp")).default; } catch { overlayProblems.push("sharp is not installed: cannot sample the hero photo (npm ci)"); }
    if (sharp) {
      const { data, info } = await sharp(join(ROOT, "public", imgRel)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const CROPS = [[1920, 1080], [1280, 800], [768, 1024], [390, 844], [390, 1100], [320, 700]]; // hero box w x h, desktop to phone
      let worst = Infinity, pts = 0;
      for (const [W, H] of CROPS) {
        const sc = Math.max(W / info.width, H / info.height);
        const offX = (info.width * sc - W) * px, offY = (info.height * sc - H) * py;
        for (let y = 0; y < H; y += 4) {
          const a = alphaAt(y / H);
          const sy = Math.min(info.height - 1, Math.floor((y + offY) / sc));
          for (let x = 0; x < W; x += 4) {
            const sx = Math.min(info.width - 1, Math.floor((x + offX) / sc));
            const i = (sy * info.width + sx) * 3;
            const r = ratioL(textL, lumRGB(blend(a, [data[i], data[i + 1], data[i + 2]])));
            if (r < worst) worst = r;
            pts++;
          }
        }
      }
      checkValue(`hero overlay: white text over the real photo, ${pts} sampled points at ${CROPS.length} crops`, worst, 4.5, imgRel);
    }
  }
}

// ---- 5. Guard rails ----
const guard = [];
const sageText = css.match(/[^-\w](?:color)\s*:\s*var\(--color-sage\)/g);
if (sageText) guard.push("sage (--color-sage) used as a text color. Use --color-deep-sage.");
const BUTTON_SEL = /\.(btn|nav-cta|nav-toggle)\b/;
for (const [, selector, body] of rules) {
  const bg = body.match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/)?.[1] ?? "";
  if (/--color-sage\b/.test(bg) && BUTTON_SEL.test(selector)) guard.push(`sage used as a button fill: ${selector.trim()}. Use --color-deep-sage.`);
  // Forest only on the hero, the brand band and the footer.
  if (/--color-(surface-dark|forest)\b/.test(bg) && !selector.split(",").every((s) => /^\s*\.(hero|brand-band|site-footer)\s*$/.test(s))) {
    guard.push(`forest used as a surface outside the hero, brand band and footer: ${selector.trim().replace(/\s+/g, " ")}`);
  }
  // Deep-sage fills only on buttons.
  if (/--color-(primary|deep-sage)\b/.test(bg) && !selector.split(",").every((s) => BUTTON_SEL.test(s) || /\.skip\b/.test(s))) {
    guard.push(`deep-sage used as a surface: ${selector.trim().replace(/\s+/g, " ")}. Deep-sage is for buttons, links and accents.`);
  }
}
// Buttons are square.
const btn = rules.find(([, sel]) => sel.trim() === ".btn");
if (!btn || !/border-radius\s*:\s*0\b/.test(btn[2])) guard.push(".btn must have border-radius:0 (square buttons).");
if (/\.btn-light\b/.test(css)) guard.push("index.css has .btn-light (an inverted button style).");
// Focus ring: 2px deep-sage with 2px offset everywhere; ivory ring on forest and over the hero photo.
if (!/:focus-visible\s*\{[^}]*outline\s*:\s*2px solid var\(--color-focus\)[^}]*outline-offset\s*:\s*2px/.test(css)) guard.push("global :focus-visible must be a 2px --color-focus outline with a 2px offset.");
for (const zone of [".hero :focus-visible", ".brand-band :focus-visible", ".site-footer :focus-visible", ".site-header--hero:not(.is-open) :focus-visible"]) {
  if (!css.includes(zone)) guard.push(`dark zone "${zone}" needs the ivory focus ring (--color-focus-on-dark).`);
}
if (!/outline-color\s*:\s*var\(--color-focus-on-dark\)/.test(css)) guard.push("dark zones must set outline-color:var(--color-focus-on-dark).");
// Fonts are self-hosted from npm: no Google CDN anywhere.
const main = read("src/main.tsx");
for (const pkg of ["@fontsource/cormorant-garamond", "@fontsource-variable/pretendard", "@fontsource/gowun-batang"]) {
  if (!main.includes(pkg)) guard.push(`main.tsx must import ${pkg} (self-hosted font)`);
}
for (const f of ["index.html", "netlify.toml", "src/index.css", "src/tokens.css"]) {
  if (/fonts\.(googleapis|gstatic)\.com/.test(read(f))) guard.push(`${f} references the Google fonts CDN. Fonts are self-hosted.`);
}
if (!/font-family|--font-display/.test(css) || !/"Cormorant Garamond"/.test(css) || !/"Pretendard Variable"/.test(css) || !/"Gowun Batang"/.test(css)) guard.push("index.css must use Cormorant Garamond, Pretendard Variable and Gowun Batang.");

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const SKIP = new Set([join(ROOT, "src/tokens.css")]);
const LITERAL = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b(?![\w-])|\brgba?\(|\bhsla?\(/;
for (const f of walk(join(ROOT, "src"))) {
  if (SKIP.has(f) || !/\.(css|tsx?|json)$/.test(f)) continue;
  read(relative(ROOT, f)).split("\n").forEach((line, i) => {
    // "#cafe" style route anchors are not colors: only flag hex that is a whole token.
    const stripped = line.replace(/["'`]\/?[\w/-]*#[\w-]*["'`]/g, "");
    if (LITERAL.test(stripped)) guard.push(`${relative(ROOT, f)}:${i + 1} raw color: ${line.trim().slice(0, 80)}`);
  });
}
const html = read("index.html");
const theme = html.match(/name="theme-color"\s+content="(#[0-9A-Fa-f]{6})"/)?.[1]?.toUpperCase();
const mani = JSON.parse(read("public/site.webmanifest"));
const expect = (what, got, tok) => got?.toUpperCase() !== resolve(tok) && guard.push(`${what} is ${got}, tokens say ${resolve(tok)} (${tok})`);
expect("index.html theme-color", theme, "--color-surface");
expect("site.webmanifest theme_color", mani.theme_color, "--color-surface");
expect("site.webmanifest background_color", mani.background_color, "--color-surface");

// ---- 4b. Rendered pixels behind text over images (all routes, all widths) ----
const pixelProblems = [];
let pixelSummary = null;
if (process.env.CHECK_CONTRAST_STATIC === "1") {
  console.log("CHECK_CONTRAST_STATIC=1: skipping the rendered-pixel pass (not allowed in CI; the full check is the default).");
} else {
  if (!existsSync(join(ROOT, "dist/index.html"))) {
    console.log("dist/ is missing: building so the rendered-pixel pass can run...");
    const b = spawnSync("npm", ["run", "build"], { cwd: ROOT, stdio: "inherit" });
    if (b.status !== 0) pixelProblems.push("npm run build failed, so text over photos could not be measured");
  }
  if (!pixelProblems.length) {
    const { runPixelContrast } = await import("./contrast-pixels.mjs");
    const px = await runPixelContrast();
    pixelSummary = px.summary;
    pixelProblems.push(...px.problems);
  }
}

// ---- Report ----
const w = Math.max(...results.map((r) => r.label.length));
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.r.toFixed(2).padStart(5)} (need ${r.need})  ${r.label.padEnd(w)}  ${r.bg ? `${r.fg} on ${r.bg}` : r.fg}`);
if (pixelSummary) console.log(`${pixelProblems.length ? "FAIL" : "PASS"}  ${pixelSummary.worst.toFixed(2)} (need 4.5, 3 for large)  rendered pixels: ${pixelSummary.runs} text lines over photos on ${[...pixelSummary.routesWithImageText].join(", ")}, ${pixelSummary.pixels} pixels, 13 widths  worst: ${pixelSummary.worstWhere}`);
console.log(`\n${results.length} checks (${scanned} from scanning index.css, ${footerColors} footer colors, ${overlay.length} overlay stops).`);
const sections = [["Contract failures (tokens.css drifted from BRAND.md)", contract], ["Footer failures", footerProblems], ["Hero overlay failures", overlayProblems], ["Text over photos, measured on rendered pixels", pixelProblems], ["Guard rail failures", guard]];
let problems = 0;
for (const [title, list] of sections) {
  if (!list.length) continue;
  problems += list.length;
  console.log(`\n${title}:`);
  for (const g of list) console.log("  - " + g);
}
if (failed || problems) {
  console.log(`\n${failed} contrast failure(s), ${problems} other failure(s).`);
  process.exit(1);
}
console.log("All pairs pass WCAG AA; token contract holds; footer, hero overlay and guard rails pass.");
