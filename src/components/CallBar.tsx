import { useRef } from "react";
import { useIsomorphicLayoutEffect } from "@/lib/useIsomorphicLayoutEffect";
import { Link } from "react-router-dom";

export default function CallBar() {
  const ref = useRef<HTMLElement>(null);

  // Publish the bar's real height as --callbar-height (0 while it is hidden on wide screens). Body padding and scroll
  // padding read it, so the fixed bar never covers the end of the page or a focused control.
  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const publish = () => {
      const fixed = getComputedStyle(el).position === "fixed";
      root.style.setProperty("--callbar-height", fixed ? `${el.getBoundingClientRect().height}px` : "0px");
    };
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    window.addEventListener("resize", publish);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", publish);
      root.style.removeProperty("--callbar-height");
    };
  }, []);

  return (
    <section ref={ref} className="call-bar" aria-label="Contact us">
      <a className="btn" href="mailto:contacttempoacademy@gmail.com">Email us</a>
      <Link className="btn btn-ghost" to="/contact">Book by appointment</Link>
    </section>
  );
}
