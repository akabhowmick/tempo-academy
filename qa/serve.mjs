// Static server that behaves like the Netlify deploy: serves dist/, applies the [[headers]] block from netlify.toml
// (so the real Content-Security-Policy is enforced in tests), compresses responses, serves /route/index.html for clean
// URLs, and answers unknown paths with the app shell and a true 404 (the [[redirects]] rule in netlify.toml).
// Usage: node qa/serve.mjs [port] [distDir]
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, createReadStream } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { brotliCompressSync, gzipSync, constants } from "node:zlib";

const ROOT = resolve(new URL("..", import.meta.url).pathname);
const port = Number(process.argv[2] ?? 4173);
const dist = resolve(process.argv[3] ?? join(ROOT, "dist"));

const toml = readFileSync(join(ROOT, "netlify.toml"), "utf8");
const valuesBlock = toml.split("[headers.values]")[1] ?? "";
const HEADERS = {};
for (const line of valuesBlock.split("\n")) {
  const m = line.match(/^\s*([A-Za-z-]+)\s*=\s*"(.*)"\s*$/);
  if (m) HEADERS[m[1]] = m[2];
}
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".xml": "application/xml", ".txt": "text/plain", ".webmanifest": "application/manifest+json", ".ico": "image/x-icon",
};
const COMPRESSIBLE = new Set([".html", ".js", ".css", ".json", ".svg", ".xml", ".txt", ".webmanifest"]);

function resolveFile(pathname) {
  const clean = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "");
  let p = join(dist, clean);
  if (!p.startsWith(dist)) return null;
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
  if (existsSync(p) && statSync(p).isFile()) return p;
  return null;
}

createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let file = resolveFile(url.pathname);
  let status = 200;
  if (!file) { file = join(dist, "index.html"); status = 404; }
  const ext = extname(file);
  const headers = { ...HEADERS, "Content-Type": TYPES[ext] ?? "application/octet-stream" };
  headers["Cache-Control"] = file.includes(`${join(dist, "assets")}`) ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate";
  const accept = String(req.headers["accept-encoding"] ?? "");
  if (COMPRESSIBLE.has(ext)) {
    const body = readFileSync(file);
    headers.Vary = "Accept-Encoding";
    let out = body;
    if (accept.includes("br")) { out = brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }); headers["Content-Encoding"] = "br"; }
    else if (accept.includes("gzip")) { out = gzipSync(body); headers["Content-Encoding"] = "gzip"; }
    headers["Content-Length"] = out.length;
    res.writeHead(status, headers);
    res.end(req.method === "HEAD" ? undefined : out);
  } else {
    headers["Content-Length"] = statSync(file).size;
    res.writeHead(status, headers);
    if (req.method === "HEAD") res.end(); else createReadStream(file).pipe(res);
  }
}).listen(port, () => console.log(`qa/serve: ${dist} on http://localhost:${port} (headers from netlify.toml: ${Object.keys(HEADERS).join(", ")})`));
