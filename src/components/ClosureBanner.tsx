import { Link } from "react-router-dom";
import { CLOSURES, current, useToday } from "@/lib/schedule";

// The schedule announcement: closures marked `banner: true` in src/lib/schedule.ts.
// Layout renders it as the first thing inside <main>, so on the home page it sits
// directly under the header and above the hero, full width. Keyboard and screen
// reader users who use "Skip to content" land on it first. It is a labeled region
// (a landmark), is not dismissible, and disappears by itself after the closure's
// `end` date.
export default function ClosureBanner() {
  const closure = current(CLOSURES, useToday()).find((c) => c.banner);
  if (!closure) return null;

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
