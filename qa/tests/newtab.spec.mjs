// Every link that opens a new tab must carry rel="noopener noreferrer", a decorative aria-hidden icon and visually hidden
// text "(opens in a new tab)", and must not change the visible label. The only new-tab link on the site is the event
// sign-up button on /schedule, which exists only while an event is current, so the clock is set to a date when it is.
import { test, expect } from "@playwright/test";
import { DATE_EVENT } from "../lib/routes.mjs";

for (const width of [320, 390, 1280]) {
  test(`new-tab link on /schedule @${width}`, async ({ page }) => {
    await page.clock.setFixedTime(DATE_EVENT);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/schedule", { waitUntil: "networkidle" });
    const links = page.locator('a[target="_blank"]');
    expect(await links.count(), "the sign-up button should be present on this date").toBeGreaterThan(0);
    for (const a of await links.all()) {
      const href = await a.getAttribute("href");
      expect(await a.getAttribute("rel"), href).toBe("noopener noreferrer");
      expect(await a.locator('svg[aria-hidden="true"]').count(), `${href}: decorative icon`).toBe(1);
      const hidden = a.locator(".visually-hidden");
      expect((await hidden.textContent()).trim(), href).toBe("(opens in a new tab)");
      // the hidden text takes no visible space: 1px box, clipped
      const box = await hidden.boundingBox();
      expect(box.width <= 1 && box.height <= 1, `${href}: hidden text is 1px`).toBe(true);
      // the accessible name is "<label> (opens in a new tab)", with a space between
      const name = await a.evaluate((el) => el.getAttribute("aria-label") ?? el.textContent.replace(/\s+/g, " ").trim());
      expect(name).toMatch(/\S \(opens in a new tab\)$/);
      // the visible label is unchanged: everything except the hidden span
      const visible = await a.evaluate((el) => [...el.childNodes].filter((n) => !(n.nodeType === 1 && (n.classList.contains("visually-hidden") || n.tagName.toLowerCase() === "svg"))).map((n) => n.textContent).join("").trim());
      expect(visible).toBe("Register for the event");
    }
  });
}
