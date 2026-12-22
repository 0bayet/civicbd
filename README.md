# CivicBD

**See It. Report It. Solve It.**

A community platform for reporting potholes, waste, drainage, streetlight and water supply problems in Bangladesh.
This repository contains **Phase 1 (frontend)**, **Phase 2 (Supabase accounts, roles and protected pages)** and **Phase 3 (real report submission, photos, My Reports)**, **Phase 4 (public reports, map, supporters, tracking)** and **Phase 5 (admin dashboard)**, built with **React** and **Vite**.
Sign-up, login, logout, password reset, profiles and the user/admin roles are real (Supabase). Submitting reports (with a photo) and "My reports" are real too. Public lists, the map, supporters and tracking come from the database (Phase 4). Administrators review reports, verify or reject them, update statuses, add a resolution photo and private notes, and see insights (Phase 5).

> **Phase 5:** after the earlier migrations, run `supabase/migrations/20261204000000_phase5_admin.sql` and follow `docs/PHASE5_SETUP.md`.

> **Set up accounts first:** follow `docs/SUPABASE_SETUP.md`. Without `.env.local` the public site works and the account pages explain what is missing.

## Quick start

Install Node.js (LTS) from https://nodejs.org, then:

- **Windows:** double-click `start.bat`
- **macOS:** double-click `start.command` (if macOS blocks it, right-click, choose Open)
- **Linux:** run `./start.sh`

Or use the terminal:

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # local logic tests (no Supabase needed)
npm run build      # production build into the dist folder
npm run preview    # serve the production build
```

Fonts (Poppins and Noto Sans Bengali) are bundled through `@fontsource`, so the site looks the same offline. The home map needs an internet connection for its street tiles.

## Technology

| Part | Tool |
| --- | --- |
| UI library | React 19 |
| Build tool and dev server | Vite |
| Pages and URLs | react-router-dom |
| Icons | lucide-react |
| Styling | Plain CSS (`src/styles`), design tokens in `tokens.css` |
| Data | Sample data in `src/data` (reports); Supabase Auth + Postgres for accounts |
| Accounts | Supabase (`@supabase/supabase-js`), RLS policies in `supabase/migrations` |

## Routes

| Route | Page |
| --- | --- |
| `/` | Home |
| `/issues` | Issue list with search, filters, sorting and paging |
| `/issues/:id` | One report with timeline, support and copy-link buttons, related reports |
| `/report` | Report form |
| `/login`, `/register` | Real Supabase sign-in / sign-up (signed-in users are redirected by role) |
| `/forgot-password`, `/reset-password` | Password reset by email |
| `/report` | Signed-in only. Real report form: review, then save to Supabase (with optional photo) |
| `/my-reports`, `/my-reports/:id` | Signed-in only. Your own reports, photo and status history |
| `/dashboard`, `/profile` | Signed-in only. Real account info and your real report counts |
| `/admin` | Administrators only (role from the database). Review queue with filters, stat cards, Insights tab (`?tab=insights`) |
| `/admin/reports/:id` | Administrators only. Verify / reject / update status, resolution photo, private notes, history |
| `/about`, `/privacy` | Information pages |

Any other address shows the not-found page. Add `?demo=error` to `/issues` to see the error state.

## Structure

```
index.html            The single HTML page; fonts and meta tags live here
src/
  main.jsx            Starts React
  App.jsx             List of routes (URL -> page)
  pages/              One component per page
  components/         layout (shell, sidebar, header), ui, home (hero + dot map), issues, forms, dashboard
  hooks/              usePageTitle
  data/               Categories, statuses, divisions, FAQs, sample reports
  context/            AuthContext (session + profile)
  lib/                supabaseClient, profiles, redirects, authErrors, validation, formatting, sample data loader, trend lines for the stat cards (trends.js)
  styles/             tokens, base, layout, components, pages CSS
supabase/            SQL migration, first_admin.sql, tests/rls_tests.sql
docs/                SUPABASE_SETUP.md, PHASE3_SETUP.md, PHASE5_SETUP.md, ACCEPTANCE_CHECKLIST.md
tests/               Local logic tests
public/               Logos, favicon, hosting redirect file
```

See `CODE_GUIDE.md` for a reading order and a short explanation of the main ideas.

## Hosting

Because all pages are drawn in the browser, the host must send every address to `index.html`.
`public/_redirects` (Netlify) and `vercel.json` (Vercel) already do this.

## Phase boundaries

- Phase 2: accounts, roles, protected pages, RLS
- Phase 3 (this version): real reports, photo upload, My Reports, status history. Setup: `docs/PHASE3_SETUP.md`
- Phase 4: map location picker

## Design notes

- **Layout:** a top navbar (Home, Report Issue, Track Status, Map, About, plus Login and Sign Up) sits above every page. Below 1024px it becomes a menu button. The links live in `components/layout/navigation.js`.
- **Home page:** hero banner, four stat cards, a "Track Your Report" bar, Live Issue Map beside the High Priority (most upvoted) issues, Recent Reports cards, a Before & After impact showcase, categories, steps, a clickable Bangladesh division map with a live division health panel, Top Civic Heroes and FAQ. Sample data for the new sections lives in `src/data/` (`trackingData.js`, `impactStories.js`, `civicHeroes.js`).
- **Fonts:** Poppins (headings and text) and Noto Sans Bengali, bundled through `@fontsource`, so the site looks the same offline.
- **Colour:** navy text, a lavender-blue page, dark-green actions. Report status always uses the same four colours (pending red, verified blue, in progress orange, resolved green); they are defined in `styles/tokens.css`.
- **Map:** `components/home/LiveMap.jsx` uses Leaflet with free standard OpenStreetMap tiles (no API key), so it needs an internet connection to draw streets. Pins come from the `lat` and `lng` fields in `data/demoIssues.js` (rough sample positions). The Map page (`/map`) shows every report.
- **Stat cards:** the small trend lines and the green arrow numbers are worked out from the report dates in the sample data (`lib/trends.js`). The arrow number is how many were added in the most recent 7 days of data.
- **Pictures:** these live in `public/images`. `hero-monument.jpg` and `thumb-*.jpg` are sample pictures taken from the design reference; replace the files (same names) with your own photos.
- **Category tiles:** each tile in "What can you report?" has a picture window that cycles through its pictures every 4.5 seconds (tiles change at slightly different moments, and people who set "reduce motion" see a still picture). The photos listed in `data/categoryImages.js` come first, then three original illustrations per category (`components/home/CategoryScenes.jsx`), each with a little motion of its own. Roads, garbage, drainage, streetlight and water supply have a photo; public infrastructure and other issues use illustrations only.
  To add a photo: put the file in `public/images/categories/` (about 800 x 425 px works well) and add its path to the category's list in `data/categoryImages.js`.
  The photos in the project were cropped to the tile's shape and edited (noise removed, local contrast, richer colour, a light colour grade and a soft vignette). They are image edits, not AI-generated pictures.
- **Header search** sends the text to `/issues?q=...`.

## Phase 4: making the home page, map and tracker use the database

Run `supabase/migrations/20261121000000_phase4_public_reports.sql` once in Supabase (Dashboard > SQL Editor).
It makes non-rejected reports publicly readable through a safe view (no user ids), adds "Support this report" votes,
the `track_report()` lookup used by the Track bar, the `top_contributors()` leaderboard and public photo viewing.
Until it is run, the home page cannot read other people's reports. Without Supabase configured the app falls back to sample data.
To show a real before/after story, set `after_image_path` on a resolved report (see the comment in the migration).

## Phase 5B: full admin control

User blocking, roles, report edit and delete, bulk status changes, CSV export and an activity log. Setup and tests: `docs/PHASE5B_SETUP.md`. Run `supabase/migrations/20261205000000_phase5b_admin_control.sql` before using this version.

## Phase 6, part 1: votes and comments

Comments on public reports with moderation rules (no links, 10 per hour, reports from the community hide a comment after 3 different people, administrators can hide, restore and delete), one support per person per report, and a Comments tab in the admin dashboard. Setup and tests: `docs/PHASE6A_SETUP.md`. Run `supabase/migrations/20261206000000_phase6a_comments.sql` before using this version.

## Phase 6, part 2: notifications

A bell with an unread count, a Notifications page, and in-app alerts when a report changes status, when someone comments on your report, and when your account is restricted or restored. Setup and tests: `docs/PHASE6B_SETUP.md`. Run `supabase/migrations/20261207000000_phase6b_notifications.sql` before using this version.

## Phase 6, part 3: smart suggestions

While someone writes a new report, similar existing reports are suggested (same category, similar title, same area, nearby coordinates) so they can support the existing one instead. No database change is needed. Notes and test steps: `docs/PHASE6C_SETUP.md`.

## Phase 7: verification, ratings, alerts, location and duplicates
Resolution needs an after photo; reporters confirm or reopen and rate the fix; nearby issue alerts (1/3/5 km); GPS and map location picker with district detection and border check; clustered and filterable public map; smarter duplicate detection with support, dispute and admin linking; satisfaction analytics in the admin dashboard. Setup and behaviour notes: `docs/PHASE7_SETUP.md`. Run `supabase/migrations/20261208000000_phase7_verification_alerts_geo.sql` after the Phase 6 migrations.

## Phase 9: Community and language
One shared community feed with division and issue tags, replies, upvote, like/dislike, reports, and admin pin/hide/delete, plus a Bangla / English switch. See `docs/PHASE9_SETUP.md` (run the 3 SQL files first).


## Phase 10: New post, media and reports

See `docs/PHASE10_SETUP.md`. SQL order is now four files (phase8, phase8b, phase9, phase10). Tests: `npm test` and the SQL files in `supabase/tests/`.


## Phase 11: Badges, theme, stats

See `docs/PHASE11_SETUP.md`. One new SQL file (`20261213000000_phase11_badges_stats.sql`).


## Phase 12: Points, leaderboard, share card, heatmap

See `docs/PHASE12_SETUP.md`. One new SQL file (`20261214000000_phase12_points_leaderboard.sql`).
