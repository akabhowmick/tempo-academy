/// <reference types="vite-react-ssg" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { finishBuild, postProcessPage } from "./scripts/ssg-head";

// "Today" for the prerendered pages (src/lib/schedule.ts useToday): the build day in the school's time zone.
const BUILD_DAY = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

export default defineConfig({
  plugins: [react()],
  define: { __BUILD_DAY__: JSON.stringify(BUILD_DAY) },
  // Never inline assets as data: URIs. The CSP's font-src is 'self' only (fonts are self-hosted),
  // and Vite would otherwise inline the smallest font chunks as base64 and the browser would block them.
  build: { assetsInlineLimit: 0 },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  // Static site generation (vite-react-ssg): `npm run build` renders every route in src/routes.tsx to dist/<route>/index.html.
  // No browser is involved; the pages are rendered with react-dom/server in Node.
  ssgOptions: {
    dirStyle: "nested", // /courses -> dist/courses/index.html
    // The catch-all route is rendered once, as the 404 page (scripts/ssg-head.ts moves it to dist/404.html).
    includedRoutes: (paths) => [...new Set([...paths, "/404"])],
    onPageRendered: (route, html) => postProcessPage(route, html),
    onFinished: finishBuild,
    // No inlined critical CSS: its async-stylesheet trick adds an inline onload handler, which the CSP forbids.
    crittersOptions: false,
    beastiesOptions: false,
  },
});
