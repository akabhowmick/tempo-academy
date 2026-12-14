// In-page geometry probe. Runs inside the browser (serialised by Playwright), so it must be self-contained.
// Returns lists of violations; empty lists mean the page is clean at the current viewport and mode.
export function probe({ touch, offscreenSel, overlapAllow }) {
  const out = { hscroll: [], wide: [], headerOverlap: [], textOverlap: [], clipped: [], hit: [], offscreenText: [], headerTall: [] };
  const doc = document.documentElement;
  const vw = doc.clientWidth;
  const label = (el) => {
    if (!el || !el.tagName) return "?";
    const cls = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).join(".") : "";
    return `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${cls}`;
  };
  const visible = (el) => {
    if (el.checkVisibility) return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const cs = getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden" && cs.opacity !== "0";
  };
  const isOffscreenByDesign = (el) => offscreenSel.some((s) => el.closest(s));

  // 1. No horizontal scroll.
  if (doc.scrollWidth > doc.clientWidth) out.hscroll.push(`documentElement scrollWidth ${doc.scrollWidth} > clientWidth ${doc.clientWidth}`);
  if (document.body.scrollWidth > doc.clientWidth) out.hscroll.push(`body scrollWidth ${document.body.scrollWidth} > clientWidth ${doc.clientWidth}`);

  // 2. No element wider than the viewport (or poking out of it on the right).
  for (const el of document.querySelectorAll("body *")) {
    if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") continue;
    if (!visible(el) || isOffscreenByDesign(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.width > vw + 1 || r.right > vw + 1) out.wide.push(`${label(el)} width ${r.width.toFixed(1)} right ${r.right.toFixed(1)} > viewport ${vw}`);
  }

  // Header: must be tall enough to hold its content (never taller than what it published), and never overlap content.
  const header = document.querySelector("header.site-header");
  const hr = header.getBoundingClientRect();
  const published = parseFloat(getComputedStyle(doc).getPropertyValue("--header-height"));
  if (Number.isFinite(published) && Math.abs(published - hr.height) > 1) out.headerTall.push(`published --header-height ${published}px vs actual ${hr.height.toFixed(1)}px`);
  const menuOpen = !!document.querySelector(".site-nav.open");

  // 3. Text rectangles. One rect per rendered line of every visible text node, shrunk to the line box so tight
  //    headings are not reported for the font's ascender/descender overhang.
  const rects = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (!node.nodeValue.trim()) continue;
    const el = node.parentElement;
    if (!el || el.closest("script,style,noscript,template,option,svg") || !visible(el) || isOffscreenByDesign(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
    for (const q of range.getClientRects()) {
      if (q.width < 1 || q.height < 1) continue;
      const h = Math.min(q.height, lh);
      const cy = q.top + q.height / 2;
      rects.push({ l: q.left, r: q.right, t: cy - h / 2, b: cy + h / 2, node, el, text: node.nodeValue.trim().slice(0, 36) });
    }
  }
  const inHeader = (el) => header.contains(el);
  const allowOverlap = (a, b) => {
    for (const rule of overlapAllow) {
      if (rule.when === "menu-open" && !menuOpen) continue;
      const hit = (el) => el.closest(rule.selector);
      if (hit(a.el) || hit(b.el)) return true;
    }
    return false;
  };

  // 3a. Text off the left/right edge of the viewport.
  for (const q of rects) {
    if (q.r > vw + 1 || q.l < -1) out.offscreenText.push(`"${q.text}" in ${label(q.el)} spans ${q.l.toFixed(0)}..${q.r.toFixed(0)} (viewport ${vw})`);
  }

  // 3b. Any two text rects that overlap (sweep over rects sorted by top).
  const sorted = [...rects].sort((a, b) => a.t - b.t);
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    for (let j = i + 1; j < sorted.length && sorted[j].t < a.b - 1; j++) {
      const b = sorted[j];
      if (a.node === b.node) continue;
      const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l);
      const oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (ox > 1 && oy > 1 && !allowOverlap(a, b)) out.textOverlap.push(`"${a.text}" (${label(a.el)}) overlaps "${b.text}" (${label(b.el)}) by ${ox.toFixed(0)}x${oy.toFixed(0)}px`);
    }
  }

  // 3c. Header box vs the first content boxes: every text rect and interactive element outside the header
  //     must start below the header's bottom edge (the header is at scroll 0 here).
  if (window.scrollY === 0) {
    for (const q of rects) {
      if (inHeader(q.el)) continue;
      const fixed = q.el.closest(".call-bar");
      if (fixed) continue;
      if (q.b > hr.top + 0.5 && q.t < hr.bottom - 0.5 && q.r > hr.left && q.l < hr.right) out.headerOverlap.push(`"${q.text}" (${label(q.el)}) top ${q.t.toFixed(0)} is inside the header (bottom ${hr.bottom.toFixed(0)})`);
    }
    for (const el of document.querySelectorAll("main a[href], main button, main input, main select, main textarea, main summary")) {
      if (!visible(el) || isOffscreenByDesign(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.top < hr.bottom - 0.5 && r.bottom > hr.top + 0.5) out.headerOverlap.push(`${label(el)} top ${r.top.toFixed(0)} is inside the header (bottom ${hr.bottom.toFixed(0)})`);
    }
  }

  // 4. Clipped or truncated text.
  for (const el of document.querySelectorAll("body *")) {
    if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") continue;
    if (!visible(el) || isOffscreenByDesign(el)) continue;
    const cs = getComputedStyle(el);
    const clipX = cs.overflowX === "hidden" || cs.overflowX === "clip";
    const clipY = cs.overflowY === "hidden" || cs.overflowY === "clip";
    if (clipX && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) out.clipped.push(`${label(el)} scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth} with overflow-x ${cs.overflowX}`);
    if (clipY && el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 1 && el.textContent.trim()) out.clipped.push(`${label(el)} scrollHeight ${el.scrollHeight} > clientHeight ${el.clientHeight} with overflow-y ${cs.overflowY}`);
    if (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) out.clipped.push(`${label(el)} text-overflow ellipsis is truncating`);
  }
  for (const q of rects) {
    for (let a = q.el; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      const cx = cs.overflowX === "hidden" || cs.overflowX === "clip";
      const cy = cs.overflowY === "hidden" || cs.overflowY === "clip";
      if (!cx && !cy) continue;
      const ar = a.getBoundingClientRect();
      if ((cx && (q.r > ar.right + 1 || q.l < ar.left - 1)) || (cy && (q.b > ar.bottom + 1 || q.t < ar.top - 1))) {
        out.clipped.push(`"${q.text}" in ${label(q.el)} falls outside ${label(a)} (${ar.left.toFixed(0)},${ar.top.toFixed(0)} ${ar.width.toFixed(0)}x${ar.height.toFixed(0)})`);
        break;
      }
    }
  }

  // 5. Hit areas. Inline links inside running text are exempt from the size rule (WCAG 2.5.8, "inline" exception).
  const min = touch ? 44 : 24;
  const inlineInText = (el) => {
    if (el.tagName !== "A" || getComputedStyle(el).display !== "inline") return false;
    const p = el.parentElement;
    if (!p) return false;
    // Running text = the words around the link once every link inside the parent and any separators are removed.
    let rest = p.textContent;
    for (const a of p.querySelectorAll("a")) rest = rest.replace(a.textContent, "");
    return rest.replace(/[\s·|/•\u2013-]+/g, "").length >= 20; // a sentence, not a "Label: value" line
  };
  for (const el of document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [tabindex]:not([tabindex='-1'])")) {
    if (!visible(el) || isOffscreenByDesign(el)) continue;
    if (inlineInText(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < min - 0.5 || r.height < min - 0.5) out.hit.push(`${label(el)} "${(el.textContent || el.getAttribute("aria-label") || el.name || "").trim().slice(0, 28)}" is ${r.width.toFixed(0)}x${r.height.toFixed(0)}, needs ${min}x${min}`);
  }
  return out;
}

/** At the end of the page, nothing may sit under the fixed call bar. Run after scrolling to the bottom. */
export function probeBottom() {
  const bar = document.querySelector(".call-bar");
  const out = [];
  if (!bar || getComputedStyle(bar).position !== "fixed") return out;
  const br = bar.getBoundingClientRect();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!n.nodeValue.trim() || bar.contains(n)) continue;
    const el = n.parentElement;
    if (!el || el.closest("script,style,noscript,template,option,svg") || !(el.checkVisibility?.() ?? true) || el.closest(".skip,.hp")) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const q of range.getClientRects()) if (q.width > 1 && q.bottom > br.top + 1 && q.top < br.bottom && q.bottom <= window.innerHeight + 1) out.push(`"${n.nodeValue.trim().slice(0, 30)}" ends at ${q.bottom.toFixed(0)}, call bar starts at ${br.top.toFixed(0)}`);
  }
  return out;
}
