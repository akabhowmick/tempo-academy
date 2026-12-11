// Contrast check for the brand tokens. Run: npm run check:contrast
//
// Fails (exit 1) if any text/background pair in use drops under WCAG AA:
//   4.5:1 for normal text, 3:1 for large text and for UI parts (focus rings, input borders).
// Three layers:
//   1. PAIRS below: the pairs the site uses, written out by role.
//   2. A scan of src/index.css: every rule that sets both `color` and a solid
//      `background` (or a gradient made of tokens) is resolved and checked, so a new
//      pairing cannot slip in unlisted.
//   3. Guard rails: sage is never a text/link color, no raw colors outside tokens.css,
//      and the two files that cannot read CSS variables (index.html theme-color,
//      site.webmanifest) match the tokens.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (p) => readFileSync(join(ROOT, p), "utf8");

// ---- tokens: --name: #hex | var(--other) ----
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
  return /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : null; // null = alpha mix / shadow, not a solid color
}

// ---- WCAG math ----
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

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

// ---- 1. Pairs in use ----
const SURFACES = ["--color-surface", "--color-surface-alt", "--color-card"];
for (const s of SURFACES) {
  check(`body text on ${s}`, "--color-text", s);
  check(`muted text on ${s}`, "--color-text-muted", s);
  check(`heading on ${s}`, "--color-heading", s);
  check(`link on ${s}`, "--color-link", s);
  check(`link hover on ${s}`, "--color-link-hover", s);
  check(`error text on ${s}`, "--color-error", s);
  check(`focus ring on ${s} (non-text)`, "--color-focus", s, 3);
  check(`input border on ${s} (non-text)`, "--color-input-border", s, 3);
}
check("primary button: white on fill", "--color-on-primary", "--color-primary");
check("primary button hover", "--color-on-primary", "--color-primary-hover");
check("primary button edge on page (non-text)", "--color-primary", "--color-surface", 3);
check("secondary button: text on soft-green", "--color-primary", "--color-surface-alt");
check("secondary button: text on page", "--color-primary", "--color-surface");
check("light button on CTA band: text", "--color-primary", "--color-surface");
check("light button hover", "--color-primary", "--color-surface-alt");
for (const t of ["--color-on-dark", "--color-on-dark-soft", "--color-on-dark-heading"]) {
  check(`${t} on deep-sage (footer, CTA, call bar, banner)`, t, "--color-primary");
}
check("focus ring on deep-sage surfaces (non-text)", "--color-focus-on-dark", "--color-primary", 3);
check("call bar: inverted button text", "--color-primary", "--color-surface");
check("call bar: outline button border (non-text)", "--color-on-dark", "--color-primary", 3);

// ---- 2. Scan index.css rules that set color + background ----
const css = read("src/index.css").replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
let scanned = 0;
for (const [, selector, body] of rules) {
  const fgM = body.match(/(?:^|;)\s*color\s*:\s*var\((--[\w-]+)\)/);
  const bgM = body.match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/g);
  if (!fgM || !bgM) continue;
  const bgs = [...bgM.join(";").matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]);
  for (const bg of bgs) {
    scanned++;
    check(`[scan] ${selector.trim().replace(/\s+/g, " ")}`, fgM[1], bg);
  }
}

// ---- 3. Guard rails ----
const guard = [];
const sageText = css.match(/[^-\w](?:color)\s*:\s*var\(--color-sage\)/g);
if (sageText) guard.push("sage (--color-sage) used as a text color. Use --color-deep-sage.");
const sageBtn = [...css.matchAll(/([^{}]*\.(?:btn|nav-cta|nav-toggle)[^{}]*)\{([^{}]*)\}/g)].filter(([, , b]) => /background(?:-color)?\s*:[^;]*--color-sage\b/.test(b));
if (sageBtn.length) guard.push("sage used as a button fill. Use --color-deep-sage.");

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
expect("index.html theme-color", theme, "--color-primary");
expect("site.webmanifest theme_color", mani.theme_color, "--color-primary");
expect("site.webmanifest background_color", mani.background_color, "--color-surface");

// ---- Report ----
const w = Math.max(...results.map((r) => r.label.length));
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.r.toFixed(2).padStart(5)} (need ${r.need})  ${r.label.padEnd(w)}  ${r.fg} on ${r.bg}`);
console.log(`\n${results.length} pairs checked (${scanned} from scanning index.css).`);
if (guard.length) {
  console.log("\nGuard rail failures:");
  for (const g of guard) console.log("  - " + g);
}
if (failed || guard.length) {
  console.log(`\n${failed} contrast failure(s), ${guard.length} guard rail failure(s).`);
  process.exit(1);
}
console.log("All pairs pass WCAG AA; no stray colors.");
