import type { RouteRecord } from "vite-react-ssg";
import App from "@/App";
import Home from "@/pages/Home";
import Courses from "@/pages/Courses";
import Pricing from "@/pages/Pricing";
import Schedule from "@/pages/Schedule";
import About from "@/pages/About";
import TeamMember from "@/pages/TeamMember";
import Gallery from "@/pages/Gallery";
import GalleryCategory from "@/pages/GalleryCategory";
import Faq from "@/pages/Faq";
import Contact from "@/pages/Contact";
import Thanks from "@/pages/Thanks";
import Privacy from "@/pages/Privacy";
import Accessibility from "@/pages/Accessibility";
import Terms from "@/pages/Terms";
import Nondiscrimination from "@/pages/Nondiscrimination";
import TextMessaging from "@/pages/TextMessaging";
import NotFound from "@/pages/NotFound";
import { TEAM } from "@/lib/team";
import { GALLERY } from "@/lib/gallery";

// Every route is prerendered to dist/<route>/index.html at build time (vite-react-ssg) and hydrated in the browser.
// The two dynamic routes list their URLs here: only people with a bio get a page (as in src/lib/team.ts), and every
// gallery category gets one. Each real URL also needs an entry in src/lib/route-meta.json and public/sitemap.xml.
// The catch-all is rendered once, to dist/404.html (see ssgOptions.includedRoutes in vite.config.ts).
export const routes: RouteRecord[] = [
  {
    path: "/",
    element: <App />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/courses", element: <Courses /> },
      { path: "/pricing", element: <Pricing /> },
      { path: "/schedule", element: <Schedule /> },
      { path: "/about", element: <About /> },
      { path: "/about/:slug", element: <TeamMember />, getStaticPaths: () => TEAM.filter((p) => p.bio).map((p) => `/about/${p.slug}`) },
      { path: "/gallery", element: <Gallery /> },
      { path: "/gallery/:slug", element: <GalleryCategory />, getStaticPaths: () => GALLERY.map((c) => `/gallery/${c.slug}`) },
      { path: "/faq", element: <Faq /> },
      { path: "/contact", element: <Contact /> },
      { path: "/thanks", element: <Thanks /> },
      { path: "/privacy", element: <Privacy /> },
      { path: "/accessibility", element: <Accessibility /> },
      { path: "/terms", element: <Terms /> },
      { path: "/nondiscrimination", element: <Nondiscrimination /> },
      { path: "/text-messaging", element: <TextMessaging /> },
      { path: "*", element: <NotFound /> },
    ],
  },
];
