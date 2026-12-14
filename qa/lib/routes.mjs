import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Every URL in public/sitemap.xml (paths only), plus the noindex thank-you page, so all 30 real pages are covered. */
export const SITEMAP_ROUTES = [...readFileSync(join(ROOT, "public/sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
export const ROUTES = [...SITEMAP_ROUTES, "/thanks"];
/** A path that does not exist: must render the 404 page with a real 404 status. */
export const NOT_FOUND_ROUTE = "/this-page-does-not-exist";
export const ALL_ROUTES = [...ROUTES, NOT_FOUND_ROUTE];
export const ORIGIN = "https://www.tempocommunityacademy.com";
export const slug = (r) => (r === "/" ? "home" : r.replace(/^\//, "").replace(/\//g, "__"));

/** Widths the brief asks for, plus a landscape phone. */
export const VIEWPORTS = [320, 360, 375, 390, 414, 600, 768, 820, 1024, 1280, 1440, 1920].map((w) => ({ w, h: w < 600 ? 800 : w < 1024 ? 1000 : 900, label: String(w) }))
  .concat([{ w: 667, h: 375, label: "667x375 landscape" }]);
/** At or below this width the 44x44 touch target rule applies (phones, small tablets, iPad portrait). */
export const TOUCH_MAX_WIDTH = 1024;
/** Fixed dates for the clock. A closure shows the announcement from now until its end date, so the Thanksgiving banner
 *  (ends 2026-12-02) is absent on the first date and present on the second. */
export const DATE_NO_BANNER = new Date("2026-12-14T12:00:00");
export const DATE_BANNER = new Date("2026-11-25T12:00:00");
/** The Dec 12 2026 event is on /schedule until its end date, with its sign-up link (a forms.gle link that opens in a new tab).
 *  None of the other dates show it, so anything about that link has to be tested on this one. */
export const DATE_EVENT = new Date("2026-12-10T12:00:00");
