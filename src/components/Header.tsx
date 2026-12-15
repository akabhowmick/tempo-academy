import { useEffect, useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "@/lib/useIsomorphicLayoutEffect";
import { NavLink, Link } from "react-router-dom";

const LINKS = [
  { to: "/", label: "Home" },
  { to: "/courses", label: "Courses" },
  { to: "/schedule", label: "Schedule" },
  { to: "/pricing", label: "Pricing" },
  { to: "/about", label: "About" },
  { to: "/gallery", label: "Gallery" },
  { to: "/faq", label: "FAQ" },
];

// `overHero`: the home page's header is transparent over the hero photo with white links and an
// outlined contact button. Inner pages, and any page while the mobile menu is open, get the solid header.
export default function Header({ overHero = false }: { overHero?: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  // Over the hero the header is fixed and transparent at the top of the page, then turns solid once scrolled.
  useEffect(() => {
    if (!overHero) return;
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overHero]);

  // Publish the header's real height as --header-height. The hero, the scroll padding and the mobile menu all read it,
  // so a wrapped wordmark or a larger font can never let the header cover the content below it.
  useIsomorphicLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty("--header-height", `${el.getBoundingClientRect().height}px`);
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--header-height");
    };
  }, []);

  // While the mobile menu is open: Escape closes it from anywhere on the page and returns focus to the Menu button,
  // and Tab / Shift+Tab cycle through the Menu button and the menu links instead of walking into the page behind it.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      const header = headerRef.current;
      if (e.key !== "Tab" || !header || !toggleRef.current) return;
      if (getComputedStyle(toggleRef.current).display === "none") return; // desktop layout: no menu panel, no trap
      const items = Array.from(header.querySelectorAll<HTMLElement>("button, a[href]")).filter((n) => n.offsetParent !== null);
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!header.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header ref={headerRef} className={`site-header${overHero ? " site-header--hero" : ""}${overHero && !scrolled ? " site-header--clear" : ""}${open ? " is-open" : ""}`}>
        <div className="wrap header-row">
          <Link className="brand" to="/" aria-label="TEMPO Community Academy home">
            <img src="/assets/logo.webp" width={48} height={48} alt="" />
            <span>TEMPO Community Academy</span>
          </Link>
          <button
            ref={toggleRef}
            className="nav-toggle"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((o) => !o)}
          >
            Menu
          </button>
          <nav
            id="site-nav"
            className={`site-nav${open ? " open" : ""}`}
            aria-label="Main"
          >
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === "/"}
                onClick={() => setOpen(false)}
              >
                {l.label}
              </NavLink>
            ))}
            <Link className="nav-cta" to="/contact" onClick={() => setOpen(false)}>Contact</Link>
          </nav>
        </div>
      </header>
    </>
  );
}
