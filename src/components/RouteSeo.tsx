import { Head } from "vite-react-ssg";
import { useLocation } from "react-router-dom";
import routeMeta from "@/lib/route-meta.json";

const BASE_URL = "https://www.tempocommunityacademy.com";
const SITE_NAME = "TEMPO Community Academy";
type Meta = { title: string; description: string; noindex?: boolean };
const META = routeMeta as Record<string, Meta>;

/**
 * Title, description, canonical, Open Graph and Twitter tags for the current URL, from src/lib/route-meta.json (the single
 * source of per-page metadata). Rendered once, in the root layout (src/App.tsx). vite-react-ssg's <Head> writes these tags
 * into every prerendered HTML file at build time and keeps them in step on client-side navigation, so the raw HTML that
 * crawlers and link previews read matches what the browser shows. A path with no entry (an unknown URL, or an unknown
 * team or gallery slug) gets the "/404" entry, which is noindex.
 * Static tags that never change per page (og:site_name, og:type, og:image, twitter:card, twitter:image) live in index.html.
 */
export default function RouteSeo() {
  const { pathname } = useLocation();
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const path = META[clean] && clean !== "/404" ? clean : "/404";
  const { title, description, noindex } = META[path];
  const fullTitle = path === "/" ? title : `${title} | ${SITE_NAME}`;
  const url = `${BASE_URL}${path}`;
  return (
    <Head>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <link rel="canonical" href={url} />
      {noindex && <meta name="robots" content="noindex" />}
    </Head>
  );
}
