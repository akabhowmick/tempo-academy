// Responsive image helper. `npm run` nothing: the smaller copies (name-480.webp, ...) are generated once by
// scripts/make-responsive-images.mjs and committed next to the originals in public/assets.
// Usage: <img {...photo("program-art.webp", 1200, [480, 800], SIZES.half)} width={1200} height={900} ... />
export function photo(file: string, fullWidth: number, widths: number[], sizes: string) {
  const base = file.replace(/\.webp$/, "");
  const parts = widths.filter((w) => w < fullWidth).map((w) => `/assets/${base}-${w}.webp ${w}w`);
  parts.push(`/assets/${file} ${fullWidth}w`);
  return { src: `/assets/${file}`, srcSet: parts.join(", "), sizes };
}

// `sizes` strings for this site's layouts (the wrap is 1280px wide, so images stop growing there).
export const SIZES = {
  hero: "100vw",
  half: "(min-width: 1280px) 600px, (min-width: 641px) 50vw, 100vw", // two-column rows (Courses)
  cards3: "(min-width: 1280px) 410px, (min-width: 961px) 33vw, (min-width: 641px) 50vw, 100vw", // three-up program cards
  tiles: "(min-width: 1280px) 410px, (min-width: 721px) 33vw, 50vw", // gallery tiles
  avatar: "96px",
};
