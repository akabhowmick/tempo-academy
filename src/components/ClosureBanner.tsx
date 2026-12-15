import { Link } from "react-router-dom";
import { CLOSURES, current, useToday } from "@/lib/schedule";

// The announcement bar on top of the home hero (and, for a closure, on top of every inner page's <main>).
// It is always there, and the whole bar is one link to /schedule:
//   - while a closure marked `banner: true` in src/lib/schedule.ts is current, it announces that closure;
//   - otherwise (`alwaysShow`, the home page) it shows the standing "see the schedule" prompt, so visitors can
//     always reach the schedule from the home page. Inner pages show nothing when no closure is current.
// It is a labeled region (a landmark), is not dismissible, and a closure disappears by itself after its `end` date.
export default function ClosureBanner({ alwaysShow = false }: { alwaysShow?: boolean }) {
  const closure = current(CLOSURES, useToday()).find((c) => c.banner);
  if (!closure && !alwaysShow) return null;

  return (
    <section className="announcement" aria-label="Schedule announcement">
      <Link className="announcement-link" to="/schedule">
        <span className="wrap">
          {closure ? (
            <>
              {closure.icon && <span aria-hidden="true">{closure.icon} </span>}
              <strong>{closure.title}:</strong> we&apos;re closed {closure.date}. <span className="announcement-cta">See the schedule</span>
            </>
          ) : (
            <>
              <strong>Class schedule:</strong> weekly class times and upcoming events. <span className="announcement-cta">See the schedule</span>
            </>
          )}
        </span>
      </Link>
    </section>
  );
}
