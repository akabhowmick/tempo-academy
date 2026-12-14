// Small in-page helpers shared by several specs (serialised into the browser, so keep them self-contained).
export function parseColor(str) {
  const m = str.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  return { r, g, b, a };
}

/** Walk up from `el` to the first non-transparent background, compositing semi-transparent layers. */
export function effectiveBackground(el) {
  const layers = [];
  for (let e = el; e; e = e.parentElement) {
    const c = getComputedStyle(e).backgroundColor.match(/rgba?\(([^)]+)\)/);
    if (!c) continue;
    const [r, g, b, a = 1] = c[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    if (a > 0) layers.push({ r, g, b, a });
    if (a >= 1) break;
  }
  let base = { r: 255, g: 255, b: 255 };
  for (const l of layers.reverse()) base = { r: base.r * (1 - l.a) + l.r * l.a, g: base.g * (1 - l.a) + l.g * l.a, b: base.b * (1 - l.a) + l.b * l.a };
  return base;
}

export function luminance({ r, g, b }) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
