import { Link } from "react-router-dom";
import { CLOSURES, current } from "@/lib/schedule";

// The schedule announcement: closures marked `banner: true` in src/lib/schedule.ts.
// Layout renders it as the first thing inside <main>, so on the home page it sits
// directly under the header and above the hero, full width. Keyboard and screen
// reader users who use "Skip to content" land on it first. It is a labeled region
// (a landmark), is not dismissible, and disappears by itself after the closure's
// `end` date.
//
// `always` (home page only): when no closure is active, show a standing banner that links to the schedule, so
// visitors can reach it from the top of the home page at any time. A closure announcement takes the same slot
// while it is active, and it links to the schedule too, so there is never more than one banner.
export default function ClosureBanner({ always = false }: { always?: boolean }) {
  const closure = current(CLOSURES).find((c) => c.banner);
  if (!closure) {
    if (!always) return null;
    return (
      <section className="announcement announcement--link" aria-label="Schedule">
        <Link to="/schedule" className="announcement-link">
          <span className="wrap">
            Class days and times are on the schedule. <strong>See the schedule <span aria-hidden="true">&rarr;</span></strong>
          </span>
        </Link>
      </section>
    );
  }

  return (
    <section className="announcement" aria-label="Schedule announcement">
      <div className="wrap">
        {closure.icon && <span aria-hidden="true">{closure.icon} </span>}
        <strong>{closure.title}:</strong> we&apos;re closed {closure.date}.{" "}
        <Link to="/schedule">See the schedule</Link>
      </div>
    </section>
  );
}
