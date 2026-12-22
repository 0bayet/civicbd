# Phase 10: New post, media, reports in the community, login animation

## 1. Run the SQL (Supabase SQL Editor, in this order)

1. `supabase/migrations/20261209000000_phase8_community.sql`
2. `supabase/migrations/20261210000000_phase8b_likes.sql`
3. `supabase/migrations/20261211000000_phase9_shared_community.sql`
4. `supabase/migrations/20261212000000_phase10_community_reports.sql`

If you already ran 1 to 3 earlier, run only file 4. Each file can be run again safely.

Optional check: run `supabase/tests/phase9_rls_tests.sql` and `supabase/tests/phase10_rls_tests.sql`. Every line should say PASS.

## 2. What is new

- Community page shows only posts. The **New post** button opens a window with message, one photo or video (photo: JPG/PNG/WebP up to 5 MB; video: MP4/WebM up to 25 MB), division and issue tags, and an optional public report (type its CBD number).
- Edit your own post for 15 minutes. Mute a person (hides their posts for you only). Unmute all from the community page.
- Admin pin or hide sends a notification to the author. Replies notify the post author. Notifications open the community page.
- Reports: **Trending this week** sort in the reports list; up to 3 extra photos on a new report; admin **Hotspots this week** panel inside Insights (3 or more open reports of the same kind in one district in 7 days).
- Login and sign-up pages show an animated scene (planting a tree, repairing a road, fixing a pipe). It stops when the device asks for reduced motion.

## 3. Not included

@mentions, following tags, video on reports, SMS or email, push alerts. These need a server or paid services.

## 4. Known gap

When an admin deletes a report, its extra photo files stay in storage (the database rows are removed). Clean them from the Storage page if needed.
