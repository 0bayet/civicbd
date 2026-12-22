# Phase 12: Points, leaderboard, share card, heatmap

## 1. Run the SQL

Run only: `supabase/migrations/20261214000000_phase12_points_leaderboard.sql`
(Earlier files 8, 8b, 9, 10, 11 must already be run.)

Optional check: `supabase/tests/phase12_rls_tests.sql` (every line should say PASS).

## 2. What is new

- **My impact** (Dashboard): civic points and a level (Newcomer, Neighbour, Helper, Guardian, Civic Hero). Points: 5 per accepted report (verified or later), 15 per resolved report, 2 per report you support, 1 per support you receive (up to 50). Pending reports earn nothing, so spam does not count.
- **Monthly leaderboard** (Stats page): top 10 contributors and top 10 districts for a month, with previous and next month buttons. Names are shortened (for example "Alice R."). Admins are not ranked.
- **Share this report** (report page): makes a picture ("Fixed in 4 days") and opens the phone share sheet. On a computer it downloads the picture and copies the link.
- **Fixed in N days** banner on resolved reports. The before/after slider was already on resolved reports and is unchanged.
- **Heatmap** checkbox on the map page.

## 3. Notes

- The heatmap is drawn with blurred circles on the existing map, so no new package is needed.
- Levels and points are only shown to the person who earned them. Only the monthly leaderboard is public.
