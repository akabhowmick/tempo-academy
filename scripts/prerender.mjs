// Postbuild step: writes a static HTML shell per route so link-preview bots
// (Slack, iMessage) that only read raw HTML — not run JS — see the correct
// per-page title/description/OG tags instead of the generic homepage ones.
// Browsers and Googlebot are unaffected either way; every shell loads the
// same bundle and src/lib/useSeo.ts takes over immediately on mount.
//
// Route data comes from src/lib/route-meta.json, the same file the page
// components read via useSeo, so the prerendered tags and the client-set
// tags cannot drift apart. Run automatically via the "postbuild" npm script.
//
// Every real route gets a file, including noindex ones like /thanks (with a
// robots noindex tag), because netlify.toml's catch-all fallback now answers
// with a 404 status: any route without a file here would 404 in production.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DIST = join(ROOT, "dist");
const BASE_URL = "https://www.tempocommunityacademy.com";

function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function setTitle(html, title) {
  if (!/<title>[^<]*<\/title>/.test(html)) throw new Error("No <title> tag found in template");
  return html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`);
}

/** Replace an existing <meta attr="key" ...> tag's content, or insert one before </head>. */
function upsertMeta(html, attr, key, value) {
  const tagRe = new RegExp(`<meta[^>]*\\b${attr}="${key}"[^>]*>`, "i");
  const newTag = `<meta ${attr}="${key}" content="${escapeHtml(value)}">`;
  if (tagRe.test(html)) return html.replace(tagRe, newTag);
  if (!html.includes("</head>")) throw new Error("No </head> tag found in template");
  return html.replace("</head>", `${newTag}\n</head>`);
}

/** Replace an existing <link rel="canonical" ...>, or insert one before </head>. */
function upsertCanonical(html, href) {
  const tagRe = /<link[^>]*\brel="canonical"[^>]*>/i;
  const newTag = `<link rel="canonical" href="${escapeHtml(href)}">`;
  if (tagRe.test(html)) return html.replace(tagRe, newTag);
  if (!html.includes("</head>")) throw new Error("No </head> tag found in template");
  return html.replace("</head>", `${newTag}\n</head>`);
}

/** The two font files every page needs before first paint: the Latin subsets of Pretendard Variable (body) and
 *  Cormorant Garamond regular (headings). Found by reading the built CSS, because their file names carry a content hash. */
function aboveTheFoldFonts() {
  const dir = join(DIST, "assets");
  const css = readdirSync(dir).filter((f) => f.endsWith(".css")).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
  const faces = css.match(/@font-face\{[^}]*\}/g) ?? [];
  const urlOf = (face) => face.match(/url\(([^)]+\.woff2)\)/)?.[1];
  const pretendard = faces.find((f) => /Pretendard Variable/.test(f) && /U\+20-22/.test(f));
  const cormorant = faces.find((f) => /Cormorant Garamond/.test(f) && /font-style:normal/.test(f) && /latin-400-normal/.test(f));
  const urls = [pretendard, cormorant].map((f) => f && urlOf(f)).filter(Boolean);
  if (urls.length !== 2) throw new Error(`prerender: could not find the two above-the-fold font files in the built CSS (found ${urls.length})`);
  return urls.map((u) => `<link rel="preload" href="${u}" as="font" type="font/woff2" crossorigin>`).join("\n");
}

function main() {
  const indexPath = join(DIST, "index.html");
  if (!existsSync(indexPath)) {
    console.error(`prerender: ${indexPath} not found. Run "npm run build" first.`);
    process.exit(1);
  }
  const fontPreloads = aboveTheFoldFonts();
  const template = readFileSync(indexPath, "utf8").replace("</head>", `${fontPreloads}\n</head>`);

  const routeMeta = JSON.parse(readFileSync(join(ROOT, "src/lib/route-meta.json"), "utf8"));
  // "/404" is the NotFound page's metadata, not a URL: unknown paths get the
  // index.html fallback with a 404 status (netlify.toml) and the app renders
  // NotFound. Everything else is a real route. Noindex routes (e.g. /thanks)
  // are prerendered too, but stay out of public/sitemap.xml.
  const routes = Object.entries(routeMeta).filter(([path]) => path !== "/404");

  for (const [path, meta] of routes) {
    const fullTitle = path === "/" ? meta.title : `${meta.title} | TEMPO Community Academy`;
    const url = `${BASE_URL}${path}`;

    let html = template;
    html = setTitle(html, fullTitle);
    html = upsertMeta(html, "name", "description", meta.description);
    html = upsertMeta(html, "property", "og:title", fullTitle);
    html = upsertMeta(html, "property", "og:description", meta.description);
    html = upsertMeta(html, "property", "og:url", url);
    html = upsertMeta(html, "name", "twitter:title", fullTitle);
    html = upsertMeta(html, "name", "twitter:description", meta.description);
    html = upsertCanonical(html, url);
    if (meta.noindex) html = upsertMeta(html, "name", "robots", "noindex");
    // The hero image preload in index.html is only useful on the homepage.
    if (path !== "/") html = html.replace(/<link rel="preload" as="image"[^>]*>\n?/, "");

    const outPath = path === "/" ? indexPath : join(DIST, path.replace(/^\//, ""), "index.html");
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, html);
    console.log(`prerender: wrote ${outPath.replace(ROOT + "/", "")}`);
  }
}

main();
