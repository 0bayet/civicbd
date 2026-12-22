# Phase 11: Badges, dark mode, new login design, stats page

## 1. Run the SQL

If you already ran the phase 8, 8b, 9 and 10 files, run only:

`supabase/migrations/20261213000000_phase11_badges_stats.sql`

Optional check: `supabase/tests/phase11_rls_tests.sql` (every line should say PASS).

## 2. What is new

- **Community badges**: admins show an **Admin** badge. The top 5 contributors (same ranking as "Top Civic Heroes" on the home page) show Gold Guardian, Silver Sentinel, Bronze Builder or Rising Star next to their name.
- **Dark / light mode**: the moon or sun button in the header. The first visit follows the phone or computer setting, and your choice is remembered.
- **Login and sign up**: new split design with a Log in / Sign up switch and the animated scene.
- **Map**: the map page (`/map`) already had clustered pins, status, category and locate-me. A **Division** filter is added.
- **Statistics page** (`/stats`): reports counted, resolved share, average days to resolve, citizen rating, division ranking, category chart and busiest districts. It uses the same public reports as the rest of the site.

## 3. Notes

- Dark mode was checked in a real browser on a test page that uses the project's real CSS. Walk through your other pages once in dark mode and tell me if any block still looks wrong.
- Pending reports are still public (Phase 4 design), so the stats page counts them too. Rejected reports and duplicates are not counted.
