# Phase 5 setup: admin dashboard

Phases 2, 3 and 4 must already be working, and you need at least one administrator (`supabase/first_admin.sql`).

## 1. Run the Phase 5 SQL
Supabase > **SQL Editor** > New query > paste ALL of
`supabase/migrations/20261204000000_phase5_admin.sql` > **Run**. Expected: "Success. No rows returned". Safe to run twice.

It adds:
- `is_admin()`: true only when the signed-in user's profile role is `admin`.
- Admin read access to all reports (including rejected), all history, profile names and report photos.
- `admin_notes`: private notes. Admin-only read and write, no edit, no delete.
- `admin_set_report_status()`: the **only** way to change a status. Rejecting needs a reason; a resolution photo is allowed only when resolving.
- `admin_insights()`: numbers for the Insights tab.
- Status notes are saved in the history; public tracking hides the notes of rejected reports.

Normal users still have **no** UPDATE or DELETE right on reports.

## 2. Security tests (recommended)
Paste `supabase/tests/phase5_rls_tests.sql` into a new query and run it. Choose **Run without RLS** if asked about the temporary table. Every row should say **PASS**.

## 3. Try it
1. `npm install` and `npm run dev`, sign in as the administrator (you land on `/admin`).
2. **Review queue** (default filter: Pending). Filter by status or category, search by title, place or `CBD-00042`.
3. Click **Open** on a report:
   - **Update status**: Verified / In progress / Resolved / Rejected / back to Pending. The optional message is shown to the reporter in their status history. Rejecting needs a reason.
   - Choose **Resolved** to add a **resolution photo** (shown on the public report and in Before & After).
   - **Private admin notes**: only administrators see these.
4. **Insights** tab: totals, new reports per day (7 / 30 / 90 days), category split, average time to resolve, recent activity.
5. Sign in as a normal user and open `/my-reports/<id>`: the new status, message and resolution photo appear in their history.
6. A normal user opening `/admin` or `/admin/reports/<id>` sees "Not authorised", and the database refuses their requests even if they bypass the page.

## Known limitations
- The review queue loads the newest 500 reports (search is done in the browser on those).
- A status message is visible to the reporter, and to anyone tracking by number (except for rejected reports). Never put private details in it; use a private note.
- Rejected reports are hidden from public pages, but the reporter still sees them in **My reports**.
