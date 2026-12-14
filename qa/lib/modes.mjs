// Stress modes the brief asks for. Each returns CSS to inject (or sets up the page) before the probe runs.
export const MODES = {
  normal: { css: "" },
  // Browser text zoom 200% = the default font size doubled. Everything in rem doubles with it.
  text200: { css: "html{font-size:200% !important}" },
  // A large default font size set by the user or the OS.
  font24: { css: "html{font-size:24px !important}" },
  // WCAG 1.4.12 text spacing override.
  spacing: { css: "*{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important} p{margin-bottom:2em !important}" },
};

export async function applyMode(page, mode) {
  const css = MODES[mode]?.css;
  if (css) await page.addStyleTag({ content: css });
  await settle(page);
}

/** Let fonts, layout and the ResizeObserver that publishes --header-height / --callbar-height settle. */
export async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.scrollTo(0, 0);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

/** Load every lazy image so layout is final (loading="lazy" images below the fold affect height, not overlap, but be safe). */
export async function loadAll(page) {
  await page.evaluate(async () => {
    for (const img of document.images) img.loading = "eager";
    await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
  });
}
