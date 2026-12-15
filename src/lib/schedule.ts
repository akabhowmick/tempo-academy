import { useEffect, useState } from "react";

// Weekly classes, events, and closures for the /schedule page. Class times
// are the owners' regular schedule, checked against their October 2026
// calendar. An empty events or closures list shows a "nothing posted" line.
//
// Give an event or closure an `end` date (YYYY-MM-DD) and it drops off the
// page by itself the day after. For closures, set `end` to the day classes
// resume (not the last closed day) so parents still see the notice then. A closure with `banner: true` also shows in a
// bar at the top of every page until its `end` date.
export interface ClassSlot {
  name: string;
  time: string;
}

export interface ClassDay {
  day: string;
  classes: ClassSlot[];
}

export interface Notice {
  date: string;
  title: string;
  details?: string;
  icon?: string; // decorative emoji shown around the title
  end?: string; // YYYY-MM-DD, last day the notice is relevant
  banner?: boolean; // closures only: also announce in the site-wide bar
  link?: { label: string; href: string }; // optional button, e.g. a sign-up form
}

/** Today's date in the visitor's time zone, as YYYY-MM-DD. Client only: never call it while rendering (see useToday). */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * The day the site was built (YYYY-MM-DD, New York time), baked in by vite.config.ts.
 * Pages are prerendered at build time, so the HTML shows the notices that were current on this day.
 */
declare const __BUILD_DAY__: string;
export const BUILD_DAY: string = __BUILD_DAY__;

/**
 * The day to show notices for. The first render (on the server, and on the client while it hydrates) uses the build day, so the
 * hydrated page matches the prerendered HTML exactly; right after mount it switches to the visitor's real day. When the two are
 * the same day (almost always) nothing changes on screen. If a notice has expired since the build, it disappears a moment after
 * load instead of staying until the next deploy.
 */
export function useToday() {
  const [day, setDay] = useState(BUILD_DAY);
  useEffect(() => setDay(today()), []);
  return day;
}

/** Notices whose `end` date hasn't passed on `day` (notices without one always stay). */
export function current(items: Notice[], day: string) {
  return items.filter((n) => !n.end || n.end >= day);
}

export const WEEKLY: ClassDay[] = [
  {
    day: "Wednesday",
    classes: [
      { name: "Computer Science, Beginner & Advanced", time: "4 to 5 PM" },
      { name: "Art & Design", time: "5 to 6 PM" },
    ],
  },
  {
    day: "Thursday",
    classes: [
      { name: "Computer Science, Beginner & Advanced", time: "3:30 to 4:30 PM" },
      { name: "Art: T-shirt Designing & Making", time: "4:30 to 5:30 PM" },
      { name: "Advanced Computer: Animation", time: "5:30 to 6:30 PM" },
    ],
  },
  {
    day: "Friday",
    classes: [{ name: "Dance & Body Form", time: "4 to 5 PM" }],
  },
  {
    day: "Saturday",
    classes: [
      { name: "Computer Science, Beginner & Advanced", time: "2:30 to 3:30 PM" },
      { name: "Dance & Body Form", time: "3:30 to 4:30 PM" },
      { name: "Cooking: Baking & Korean Cuisine", time: "3:30 to 5 PM" },
    ],
  },
];

export const EVENTS: Notice[] = [
  {
    date: "Saturday, December 12, 2026",
    title: "Making Wonderful Memories Together",
    details: "Join our TEMPO family for an afternoon of making wonderful memories together. Please register using the form below so we can plan for everyone!",
    icon: "🎉",
    end: "2026-12-12",
    link: { label: "Register for the event", href: "https://forms.gle/bFQX9ReWHVe9ok4YA" },
  },
];

export const CLOSURES: Notice[] = [
  {
    date: "Wednesday, November 11, 2026",
    title: "No Class: Veterans Day",
    details: "There will be no classes on Wednesday, November 11, 2026, in observance of Veterans Day. Regular classes resume the following day.",
    icon: "🇺🇸",
    end: "2026-11-11",
  },
  {
    date: "November 23–28, 2026",
    title: "Thanksgiving Holiday Break",
    details: "TEMPO Community Academy will be closed November 23–28, 2026, for Thanksgiving break. Wishing our TEMPO families a wonderful holiday! 🧡",
    icon: "🦃",
    end: "2026-12-02", // classes resume Wed 12/2, so parents still see it through the first day back
    banner: true,
  },
  {
    date: "December 24, 2026 – January 3, 2027",
    title: "Winter Break",
    details: "No classes December 24, 2026 through January 3, 2027. Classes resume the week of January 4, 2027!",
    icon: "❄️",
    end: "2027-01-04", // classes resume that week
  },
];
