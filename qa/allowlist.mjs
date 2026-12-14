// Documented exceptions for the layout probe. Every entry says WHY. Do not add an entry to turn a run green:
// an entry is only valid for something that is intentional by design.
export const ALLOW = {
  // Elements that are deliberately off-screen or visually hidden until needed. They are excluded from the
  // "wider than viewport" and hit-area checks (but the skip link IS checked when focused, in keyboard.spec).
  offscreen: [
    ".visually-hidden", // screen-reader-only text such as "(opens in a new tab)": a 1px clipped box on purpose
    ".skip", // "Skip to content": parked off-screen until it receives focus
    ".hp", // FormSubmit honeypot field: off-screen on purpose, aria-hidden, tabindex -1
  ],
  // Intentional stacking of text over text. Each needs a reason.
  overlap: [
    // While the mobile menu is open its panel overlays the page below it by design (see keyboard.spec for the focus trap).
    { when: "menu-open", selector: "header .site-nav", reason: "open mobile menu panel overlays page content by design" },
    { when: "always", selector: ".call-bar", reason: "the fixed mobile call bar overlays whatever scrolls under the bottom of the viewport; layout.spec separately asserts that at the end of the page it covers nothing" },
  ],
  // Elements allowed to scroll inside their own box (not clipped): none today.
  scrollers: [],
};
