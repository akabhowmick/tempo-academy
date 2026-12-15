// Build-time helpers for vite-react-ssg (wired up in vite.config.ts). Everything here runs in Node during `npm run build`;
// nothing in this file ships to the browser.
//
// What the old scripts/prerender.mjs did that <Head> cannot, kept here:
//  - preload the two above-the-fold font files on every page (their file names carry a content hash, so they are read from the built CSS)
//  - preload the homepage hero photo on "/" only, and the first (LCP) photo on the gallery pages
// plus guards that fail the build instead of shipping a bad page.
import { existsSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { GALLERY } from "../src/lib/gallery";
import { SIZES } from "../src/lib/img";

const ROOT = process.cwd();
const DIST = join(ROOT, "dist");

let fontPreloads: string | undefined;
/** The two font files every page needs before first paint: the Latin subsets of Pretendard Variable (body) and Cormorant Garamond regular (headings). */
function aboveTheFoldFonts(): string {
  if (fontPreloads) return fontPreloads;
  const dir = join(DIST, "assets");
  const css = readdirSync(dir).filter((f) => f.endsWith(".css")).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
  const faces = css.match(/@font-face\{[^}]*\}/g) ?? [];
  const urlOf = (face?: string) => face?.match(/url\(([^)]+\.woff2)\)/)?.[1];
  const pretendard = faces.find((f) => /Pretendard Variable/.test(f) && /U\+20-22/.test(f));
  const cormorant = faces.find((f) => /Cormorant Garamond/.test(f) && /font-style:normal/.test(f) && /latin-400-normal/.test(f));
  const urls = [pretendard, cormorant].map(urlOf).filter((u): u is string => !!u);
  if (urls.length !== 2) throw new Error(`ssg: could not find the two above-the-fold font files in the built CSS (found ${urls.length})`);
  fontPreloads = urls.map((u) => `<link rel="preload" href="${u}" as="font" type="font/woff2" crossorigin>`).join("\n");
  return fontPreloads;
}

/** The first photo of /gallery and of each album is the LCP element; preload it, with the same srcset/sizes the <img> uses. */
function galleryPreload(file: string): string {
  const base = file.replace(/\.webp$/, "");
  const small = existsSync(join(ROOT, "public/assets", `${base}-400.webp`));
  const srcset = (small ? `/assets/${base}-400.webp 400w, ` : "") + `/assets/${file} 800w`;
  return `<link rel="preload" as="image" href="/assets/${file}" imagesrcset="${srcset}" imagesizes="${SIZES.tiles}" fetchpriority="high">`;
}
const GALLERY_PRELOADS: Record<string, string> = {
  "/gallery": galleryPreload(GALLERY[0].photos[0].img),
  ...Object.fromEntries(GALLERY.map((c) => [`/gallery/${c.slug}`, galleryPreload(c.photos[0].img)])),
};

const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

/** Called for every rendered page (ssgOptions.onPageRendered). Returns the final HTML or throws. */
export function postProcessPage(route: string, html: string): string {
  // Per-page tags from <Head> land at the top of <head>, pushing <meta charset> past the first 1024 bytes where browsers look for it.
  html = html.replace(/<meta charset="[^"]*">\s*/i, "").replace("<head>", '<head><meta charset="utf-8">');
  // The hero photo preload lives in index.html (the template for every page) but only helps the homepage.
  if (route !== "/") html = html.replace(/<link rel="preload" as="image"[^>]*>\n?/, "");
  const extra = [aboveTheFoldFonts(), GALLERY_PRELOADS[route]].filter(Boolean).join("\n");
  html = html.replace("</head>", `${extra}\n</head>`);

  // Guards: a page that fails any of these must not ship.
  const problems: string[] = [];
  if (/<div id="root"><\/div>/.test(html)) problems.push("the page is an empty shell (#root has no content)");
  if (count(html, /<main[\s>]/g) !== 1) problems.push(`expected exactly one <main>, found ${count(html, /<main[\s>]/g)}`);
  if (count(html, /<h1[\s>]/g) !== 1) problems.push(`expected exactly one <h1>, found ${count(html, /<h1[\s>]/g)}`);
  if (!/<header[\s>]/.test(html) || !/<footer[\s>]/.test(html)) problems.push("missing <header> or <footer>");
  if (count(html, /<title[\s>]/g) !== 1) problems.push(`expected exactly one <title>, found ${count(html, /<title[\s>]/g)}`);
  for (const [label, re] of [["meta description", /<meta[^>]*name="description"/g], ["og:title", /<meta[^>]*property="og:title"/g], ["canonical link", /<link[^>]*rel="canonical"/g]] as const) {
    if (count(html, re) !== 1) problems.push(`expected exactly one ${label}, found ${count(html, re)}`);
  }
  if (problems.length) throw new Error(`ssg: ${route} was not rendered correctly:\n  - ${problems.join("\n  - ")}`);
  return html;
}

/** Called once after every page is written (ssgOptions.onFinished). */
export function finishBuild(): void {
  // Netlify serves /404.html, with a 404 status, for any URL that has no file. vite-react-ssg writes the catch-all route as dist/404/index.html.
  const nested = join(DIST, "404", "index.html");
  if (existsSync(nested)) {
    renameSync(nested, join(DIST, "404.html"));
    rmSync(join(DIST, "404"), { recursive: true, force: true });
  }
  if (!existsSync(join(DIST, "404.html"))) throw new Error("ssg: dist/404.html was not produced");

  // Every URL in the sitemap and every route in route-meta.json must have a prerendered file (an old safety of prerender.mjs).
  const sitemap = readFileSync(join(ROOT, "public/sitemap.xml"), "utf8");
  const paths = [...sitemap.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1] || "/");
  const meta = Object.keys(JSON.parse(readFileSync(join(ROOT, "src/lib/route-meta.json"), "utf8"))).filter((p) => p !== "/404");
  const fileFor = (p: string) => (p === "/" ? join(DIST, "index.html") : join(DIST, p.replace(/^\//, ""), "index.html"));
  const missing = [...new Set([...paths, ...meta])].filter((p) => !existsSync(fileFor(p)));
  if (missing.length) throw new Error(`ssg: no prerendered page for: ${missing.join(", ")}. Add the route to src/routes.tsx.`);
  console.log(`ssg: ${new Set([...paths, ...meta]).size} routes prerendered, dist/404.html written`);
}
