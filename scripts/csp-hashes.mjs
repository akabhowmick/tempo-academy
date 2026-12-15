// Post-build step (npm runs it automatically after `npm run build`).
//
// vite-react-ssg writes two inline <script> blocks into every prerendered page: the router hydration data (different per
// route) and a build hash (different per build). A CSP that forbids inline scripts needs their sha256 hashes, and those
// cannot be hardcoded, so this script:
//   1. reads every dist/**/*.html and hashes the exact text of every executable inline <script>,
//   2. writes dist/_headers with the full Content-Security-Policy (script-src 'self' + the union of hashes + Plausible),
//   3. re-reads what it wrote and fails the build if any page has an inline script the policy does not allow.
//
// netlify.toml keeps every other header. It no longer carries a Content-Security-Policy: that one lives here,
// so there is exactly one place to change it. No browser, no dependencies: it only reads files.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const DIST = resolve(process.cwd(), "dist");

// The policy. Directives other than script-src are exactly what netlify.toml carried before the move.
//  - style-src keeps 'unsafe-inline': a few pages use React style={{...}} attributes (Courses, Pricing, Contact), and inline
//    style attributes need it however they are generated.
//  - frame-src allows the Google Maps embed on /contact.
//  - form-action allows the FormSubmit contact form; FormSubmit redirects back to /thanks on this site ('self').
//  - script-src / connect-src allow Plausible (plausible.io). Swapping to Fathom? Replace both plausible.io entries with cdn.usefathom.com.
const POLICY_PARTS = {
  "default-src": ["'self'"],
  "base-uri": ["'self'"],
  "object-src": ["'none'"],
  "frame-ancestors": ["'none'"],
  "img-src": ["'self'", "data:"],
  "style-src": ["'self'", "'unsafe-inline'"],
  "font-src": ["'self'"],
  "frame-src": ["https://www.google.com"],
  "form-action": ["'self'", "https://formsubmit.co"],
  "script-src": null, // built below: 'self' + hashes + plausible
  "connect-src": ["'self'", "https://plausible.io"],
  "upgrade-insecure-requests": [],
};

const fail = (msg) => {
  console.error(`\n[csp-hashes] FAILED: ${msg}\n`);
  process.exit(1);
};

const htmlFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? htmlFiles(join(dir, e.name)) : e.name.endsWith(".html") ? [join(dir, e.name)] : [],
  );

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
// Only JavaScript-typed scripts are executed (and so governed by script-src). Data blocks such as application/ld+json
// (the homepage's structured data, which index.html puts on every page) are never executed and CSP does not apply to them.
const isExecutable = (attrs) => {
  const type = /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
  const t = type ? (type[1] ?? type[2] ?? type[3]).trim().toLowerCase() : "";
  return t === "" || t === "module" || /(java|ecma)script/.test(t);
};
const hasSrc = (attrs) => /\bsrc\s*=/i.test(attrs);

// What the browser hashes: the script's text with line endings normalised the way the HTML parser does.
const sha256 = (text) => `'sha256-${createHash("sha256").update(text.replace(/\r\n?/g, "\n"), "utf8").digest("base64")}'`;

// The only inline scripts this site should ever have. The policy is built from whatever is on the pages, so without this
// check any inline script that sneaked into a page would be allowed automatically.
const KNOWN_SHAPES = [
  /^window\.__staticRouterHydrationData = JSON\.parse\(/, // router hydration data (per route)
  /^window\.__VITE_REACT_SSG_HASH__ = '[\w-]+'$/, // build hash (per build)
];

const inlineScripts = (html) => {
  const out = [];
  for (const m of html.matchAll(SCRIPT)) {
    const [, attrs, text] = m;
    if (hasSrc(attrs) || !isExecutable(attrs) || text.trim() === "") continue;
    out.push(text);
  }
  return out;
};

// Inline event handlers (onclick="...") and javascript: URLs are blocked by a hash-only script-src. None exist today;
// fail loudly if one ever appears instead of shipping a silently broken page.
const INLINE_HANDLER = /<[a-z][^>]*\s(on[a-z]+)\s*=/i;
const JS_URL = /\s(?:href|src|action|formaction)\s*=\s*["']?\s*javascript:/i;

if (!existsSync(DIST)) fail("dist/ does not exist. Run the build first.");
const files = htmlFiles(DIST);
if (files.length === 0) fail("no HTML files in dist/.");

const hashes = new Set();
const perPage = new Map();
for (const file of files) {
  const html = readFileSync(file, "utf8");
  const rel = relative(DIST, file);
  const stripped = html.replace(SCRIPT, ""); // handler-looking text inside scripts is not markup
  if (INLINE_HANDLER.test(stripped)) fail(`${rel} has an inline event-handler attribute, which the CSP blocks.`);
  if (JS_URL.test(stripped)) fail(`${rel} has a javascript: URL, which the CSP blocks.`);
  const scripts = inlineScripts(html);
  for (const text of scripts) {
    if (!KNOWN_SHAPES.some((re) => re.test(text.trim()))) {
      fail(`${rel} has an inline script that is not one of vite-react-ssg's two known scripts:\n  ${text.trim().slice(0, 120)}\nIf this is intended (or vite-react-ssg changed), update KNOWN_SHAPES in scripts/csp-hashes.mjs.`);
    }
  }
  const hs = scripts.map(sha256);
  perPage.set(rel, hs);
  hs.forEach((h) => hashes.add(h));
}
if (hashes.size === 0) fail("found no inline scripts at all; vite-react-ssg's output format may have changed. Check dist/index.html.");

const scriptSrc = ["'self'", ...[...hashes].sort(), "https://plausible.io"];
const policy = Object.entries(POLICY_PARTS)
  .map(([directive, values]) => [directive, ...(values ?? scriptSrc)].join(" "))
  .join("; ");

writeFileSync(join(DIST, "_headers"), `/*\n  Content-Security-Policy: ${policy}\n`);

// Verify from what was actually written, not from the in-memory set.
const written = readFileSync(join(DIST, "_headers"), "utf8");
const writtenScriptSrc = /script-src ([^;\n]*)/.exec(written)?.[1].split(" ") ?? [];
if (writtenScriptSrc.includes("'unsafe-inline'")) fail("script-src contains 'unsafe-inline'.");
const missing = [];
for (const [rel, hs] of perPage) for (const h of hs) if (!writtenScriptSrc.includes(h)) missing.push(`${rel}: ${h}`);
if (missing.length) fail(`inline scripts not covered by the policy:\n  ${missing.join("\n  ")}`);

console.log(
  `[csp-hashes] ${files.length} pages, ${hashes.size} distinct inline-script hashes -> dist/_headers (script-src 'self' + hashes + plausible.io, ${written.length} bytes)`,
);
