import { ViteReactSSG } from "vite-react-ssg";
import { routes } from "./routes";
// Fonts are self-hosted from npm (no Google CDN): Cormorant Garamond for headings, Pretendard Variable
// for body text, Gowun Batang as the Korean fallback for headings. Chunked by unicode-range, so a
// page only downloads the pieces it uses (the site has no Hangul today, so no Korean chunk loads).
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/latin-400-italic.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "@fontsource-variable/pretendard/dynamic-subset.css";
import "@fontsource/gowun-batang/400.css";
import "./index.css";

// Static site generation: the same routes are rendered to HTML at build time and hydrated in the browser.
export const createRoot = ViteReactSSG({ routes });
