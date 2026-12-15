# Tempo Community Academy - React + TypeScript (Vite)

Vite + React 18 + TypeScript, react-router-dom for routing, and
[vite-react-ssg](https://github.com/Daydreamer-riri/vite-react-ssg) for static site
generation. Plain CSS, no Tailwind. Every page is rendered to HTML at build time
and hydrated in the browser. There is no server component.

## Run it
```
npm install
npm run dev
```
Then open http://localhost:5173

## Build & deploy
```
npm run build
```
Runs `tsc -b && vite-react-ssg build`, which renders every route to
`dist/<route>/index.html` (see "Static site generation" below), then a
`postbuild` step (`scripts/csp-hashes.mjs`) writes `dist/_headers` with the
Content-Security-Policy. The build takes a few seconds and needs no browser.
Deploys to **Netlify**: `netlify.toml` sets the build command, the 404 rule
(unknown URLs get the prerendered `404.html` with a true 404 status) and the
security headers (HSTS and friends); the CSP comes from `dist/_headers`. It
would also work on any static host that serves `<dir>/index.html` for a
request to `/<dir>` (Vercel, GitHub Pages, S3, nginx) with an equivalent
404 page and header config swapped in.

### Environment variables
Copy `.env.example` to `.env.local` for local dev (gitignored), or set in
Netlify's Site settings → Environment variables for production builds.

| Variable | Purpose |
| --- | --- |
| `VITE_FORMSUBMIT_ID` | [FormSubmit](https://formsubmit.co) endpoint for the contact form, which posts to `https://formsubmit.co/<value>`. Use the inbox email address only for the one-time activation, then the random-string ID (see below). Until set, the form on `/contact` is disabled and shows an email fallback instead of posting to a dead endpoint. |

#### Activating the contact form (FormSubmit)
1. `VITE_FORMSUBMIT_ID` is already set to the inbox address
   (`contacttempoacademy@gmail.com`) in the committed `.env.production`, so
   any deploy has a live form. Deploy and submit the form once.
2. FormSubmit emails that inbox an activation link. Click it.
3. Optional: FormSubmit then gives a random-string ID for the form. You can
   put that ID in `.env.production` (or a Netlify env var, which overrides
   it) and redeploy. The address is public on every page anyway.

The form is a plain POST (no JS fetch). Hidden fields set the redirect back to
`/thanks` on whatever host served the page (`_next`, so tests on the
netlify.app address come back there), turn off FormSubmit's captcha page (`_captcha`; the
`_honey` honeypot field catches bots instead), use the table email layout
(`_template`), and set the email subject (`_subject`).

### Content Security Policy
`script-src` has no `'unsafe-inline'`. vite-react-ssg writes two small inline
`<script>` blocks into every page (the router's hydration data, which differs
per route, and a build hash, which changes every build), so their sha256 hashes
cannot be written down by hand. `scripts/csp-hashes.mjs` runs after every
build, hashes the exact text of each inline script on every page, and writes
`dist/_headers` with the whole policy (`script-src 'self'`, the hashes and
`https://plausible.io`; the other directives are listed in the script, with
the reason for each). It then re-reads what it wrote and **fails the build** if a
page has an inline script that is not one of the two known ones, an inline
event handler, or a `javascript:` URL, so a script added by accident can never
slip into the policy. The homepage's JSON-LD block in `index.html` is a data
block (`type="application/ld+json"`), which CSP does not govern, so it needs no
hash. **To change the policy, edit `POLICY_PARTS` in `scripts/csp-hashes.mjs`**,
not `netlify.toml`, which no longer carries a CSP.

## Structure
- `src/routes.tsx` route table (one entry per page; the two dynamic routes list their URLs); `src/App.tsx` is the root layout
  they all render inside (scroll reset, SEO tags, error boundary)
- `src/pages/` one file per route: Home, Courses, Schedule, Pricing, About,
  TeamMember, Gallery, GalleryCategory, Faq, Contact, Thanks, Privacy, Terms,
  Nondiscrimination, TextMessaging, Accessibility, NotFound
- `src/lib/` data the owners update: `team.ts` (bios), `schedule.ts`
  (weekly classes, events, closures), `gallery.ts` (photo categories)
- `src/components/Header.tsx` mobile nav toggle (React state), `Footer.tsx`,
  `CallBar.tsx`, `Layout.tsx` wraps every page, `ErrorBoundary.tsx` top-level
  crash guard (wraps the routed page in `src/App.tsx`)
- `src/lib/route-meta.json` single source of truth for each route's title,
  description, and noindex flag
- `src/components/RouteSeo.tsx` turns that file into the title, description,
  OG/twitter, canonical and robots tags for the current URL (vite-react-ssg's
  `<Head>`), in every prerendered file and on client-side navigation
- `scripts/ssg-head.ts` build-time helpers: font and image preloads, checks that
  fail the build if a page is not fully rendered; `scripts/csp-hashes.mjs`
  postbuild step, see "Content Security Policy" above
- `src/index.css` all styling, brand tokens in `:root`
- `public/assets/` icons, OG image, optimized WebP photos (generated, see
  "Images" below)
- `public/robots.txt`, `sitemap.xml`, `site.webmanifest`
- `netlify.toml` build command, 404 rule, and security headers

## Static site generation
`npm run build` renders every route in `src/routes.tsx` with `react-dom/server`
in Node (no browser) and writes it to `dist/<route>/index.html`: the full page
(header, content, footer) plus its title, description, OG/twitter, canonical
and robots tags from `src/lib/route-meta.json`. Visitors with JavaScript off and
crawlers or link previews that do not run it see the real page; in a browser,
React then hydrates the same markup. That includes each team bio page
(`/about/<slug>`) and noindex pages like `/thanks`. Only indexable routes are
listed in `public/sitemap.xml`.

The build fails, instead of shipping a bad page, if any page lacks a `<main>`,
exactly one `<h1>`, a header or footer, or has a duplicate title, description or
canonical tag, or if a sitemap URL or a route in `route-meta.json` has no file.

**Writing components that prerender.** Pages render once on the server, so
anything that touches `window`, `document` or `localStorage` must run in an
effect or event handler, never while rendering. Anything that depends on the
current time must also render the same thing on the server and on the first client
render, then update after mount: see `useToday()` in `src/lib/schedule.ts`
(notices and the footer year start from the build day, then switch to the
visitor's day). Use `useIsomorphicLayoutEffect` instead of `useLayoutEffect`.
The prerendered notices are as of the build day, so redeploying daily (a Netlify
build hook on a schedule) keeps the no-JavaScript version current.

### Real 404s
`netlify.toml`'s catch-all (`/*` → `/404.html`) uses status 404. Real files
win over redirects on Netlify, so it only matches unknown paths, which get the
prerendered NotFound page (`dist/404.html`, noindex) with a true 404 status.
The `/404` entry in `route-meta.json` is that page's metadata, not a route.
**Any new route must be added to `src/routes.tsx`, `route-meta.json` and, if
indexable, `public/sitemap.xml`**: the build fails if one is missing.

Note: `npm run preview` (Vite's own static server) does not apply Netlify's
404 rule or `dist/_headers`, so it is for a quick look only; the CSP is only
enforced on Netlify (or any server that applies `dist/_headers`).

## Images
Raw client photos live in `assets-src/` (gitignored, never committed). Run
`npm run optimize` (`scripts/optimize-images.mjs`, uses sharp) to regenerate
the WebP files in `public/assets/`: auto-rotated, resized to 2x their rendered
size, metadata and GPS stripped. `ASSETS.md` maps each source file to its slot.
To swap a photo, edit the list in the script (each entry's `focus` point
keeps the people centered in the crop), re-run it, and update width/height
in the component if the output size changed.

## Content still to come
| Slot | Status |
| --- | --- |
| Team in `src/lib/team.ts` | Each bio gets its own `/about/<slug>` page (also add it to `route-meta.json` and `sitemap.xml`) |

## Booking, when you scope it
No backend yet, contact form still posts to FormSubmit. When booking is
ready: add Supabase for availability/appointments and an API layer (Netlify
Functions work fine alongside a Vite SPA), then swap the contact form's
program-select block for a real slot picker.

## Analytics
[Plausible](https://plausible.io) is wired up in `index.html` (cookieless,
no consent banner needed — see `src/pages/Privacy.tsx`). The tracked domain
is hardcoded as `tempocommunityacademy.com`; update it there if the
production domain changes.

## TODO before launch
Owner-blocked or deploy-only items remaining — see `todo.md` for the full,
checkable list with more detail.
1. Activate FormSubmit (see "Activating the contact form" above), swap in
   the random-string ID, and test delivery from an outside email address.
2. Pricing, hours, and address are confirmed. Email is the main contact.
   Phones are listed per language only: Korean 917-582-9560 (Inae),
   English & Spanish 929-810-8648 (Cesia).
3. Get the remaining photos and bios (see "Content still to come" above).
4. Confirm the Plausible domain/site setup matches production.
5. Add uptime monitoring.
6. Run Lighthouse mobile on the deployed site and record scores.
7. Verify the Google Business Profile name/address matches the footer.
8. Smoke test per the Kordane launch checklist.
