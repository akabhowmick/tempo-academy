// Writes smaller copies of the site's photos next to the originals so pages can offer a `srcset`:
//   name.webp (original, unchanged)  ->  name-480.webp, name-800.webp ... (only widths smaller than the original).
// The originals in public/assets are the largest versions we have (the raw client files are not in the repo), so this never
// upscales. Run: node scripts/make-responsive-images.mjs   (idempotent; re-run after adding or replacing a photo).
import { readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "assets");
// prefix -> widths to generate. Keep in step with src/lib/img.ts, which lists the same widths.
const PLAN = [
  { re: /^hero-/, widths: [480, 800] },
  { re: /^program-/, widths: [480, 800] },
  { re: /^(gallery|more)-/, widths: [400] },
  { re: /^team-/, widths: [200] },
];
for (const f of readdirSync(DIR).filter((n) => n.endsWith(".webp") && !/-\d+\.webp$/.test(n))) {
  const plan = PLAN.find((p) => p.re.test(f));
  if (!plan) continue;
  const meta = await sharp(join(DIR, f)).metadata();
  for (const w of plan.widths.filter((w) => w < meta.width)) {
    const out = f.replace(/\.webp$/, `-${w}.webp`);
    await sharp(join(DIR, f)).resize({ width: w }).webp({ quality: 74, effort: 5 }).toFile(join(DIR, out));
    console.log("wrote", out);
  }
}
