import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  // Never inline assets as data: URIs. The CSP's font-src is 'self' only (fonts are self-hosted),
  // and Vite would otherwise inline the smallest font chunks as base64 and the browser would block them.
  build: { assetsInlineLimit: 0 },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
