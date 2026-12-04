# Phase 3 setup: real reports and photos

Phase 2 must already be working (accounts, `profiles` table).

## 1. Run the Phase 3 SQL
Supabase > **SQL Editor** > New query > paste ALL of
`supabase/migrations/20261120000000_phase3_reports.sql` > **Run**.
Expected: "Success. No rows returned". It is safe to run twice.

It creates:
- `reports` and `report_status_history` tables (with row level security)
- a **private** Storage bucket `report-images` (5 MB limit, JPG/PNG/WebP only) and its folder rules
- triggers: first status entry on creation, 20-reports-per-24-hours limit

## 2. Check it
- **Table Editor**: you should see `reports` and `report_status_history`.
- **Storage**: you should see a bucket called `report-images` (marked private).

## 3. Run the security tests (optional but recommended)
Paste `supabase/tests/phase3_rls_tests.sql` into a new query and run it. If a warning about RLS on a table
appears, choose **Run without RLS** (the table is a temporary one that is removed at the end).
You should get 15 rows, every one **PASS**.

## 4. Try it on the website
1. `npm install` (no new packages in Phase 3, but it is harmless) and `npm run dev`.
2. Log in, open **Report Issue**, fill the form, optionally add a photo, click **Review my report**, then **Submit report**.
3. You land on a "Your report was saved" screen with a reference like `CBD-00001`.
4. Open **My reports** in the menu: the report is listed. Click **View** to see details, photo and status history.
5. In Supabase **Table Editor > reports** the new row is there; the photo is in **Storage > report-images**.

## What stays the same (not Phase 3)
- `/issues`, the home page lists, the map and the admin page still show **sample data** (Phase 4 and 5).
- You cannot edit or delete a report yet. Administrators cannot review reports yet (Phase 5).

## Security notes
- The browser can only send: title, description, category, location, coordinates, notes, photo path.
  `user_id`, `status`, dates and the reference number are filled in by the database.
- A user can only read their own reports, history and photos.
- The photo's real file type is checked in the browser (first bytes), and the bucket enforces size and type on the server.
- Photos are private. They are shown through temporary (1 hour) links.
