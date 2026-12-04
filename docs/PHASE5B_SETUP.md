# Phase 5B setup: full admin control

Phases 2, 3, 4 and 5 must already be working.

## 1. Run the SQL (required before using the new site)
Supabase > **SQL Editor** > New query > paste ALL of
`supabase/migrations/20261205000000_phase5b_admin_control.sql` > **Run**.
Expected: "Success. No rows returned". Safe to run twice.

Run it BEFORE opening the new site. The site now reads two new profile columns, and it shows an error until the SQL has run.

Then paste `supabase/tests/phase5b_rls_tests.sql` into a new query and run it (choose **Run without RLS** if asked). Every row must say **PASS**.

## 2. What an administrator can now do
Open **/admin**. The tabs are: Review queue, Users, Activity log, Insights.

**Review queue**
- Tick reports and change many statuses at once (up to 50). Rejecting needs a message.
- Export the shown list as a CSV file.
- Open any report to edit its title, category, location and description, remove its photo or resolution photo, or delete it permanently (a reason is required).

**Users**
- Search by name or email, filter by active, blocked or administrators.
- Block a user (a reason is required). A blocked user can still sign in and read their own reports, but cannot send new reports, upload photos or support reports. They see a red notice with your reason.
- Unblock a user.
- Make a user an administrator or remove that role (asks for confirmation).
- "See this user's reports" opens the review queue filtered to that user.

**Activity log**
- Every status change, block, unblock, role change, edit, photo removal and deletion is recorded with who did it and when. Nobody can edit or delete these rows.

## 3. Safety rules built into the database
- An administrator cannot block or change the role of themselves, and cannot block another administrator (remove the role first). So at least one administrator always remains.
- Roles can only be changed through the admin function, never with a plain update.
- Deleting a report removes its history, notes and supporters too; the reason and the report number stay in the activity log. Photo files are deleted from storage by the site right after.
- Every action is checked again inside the database. Hiding a button or a page is not the security.

## 4. Things this does not do
- Deleting a login account itself is not possible from the website (it needs the secret key, which must never be in the website). Block the user here, or delete the account in Supabase > Authentication > Users.
- If photo files cannot be deleted from storage (for example a network error), the report is still deleted and the site tells you.
- Emails shown in the Users tab are copied from the login system by the SQL above. An email change is copied automatically.

## 5. Quick manual test
1. Sign in as administrator > **Users** > Manage a test user > Block with a reason.
2. Sign in as that test user: the red notice appears and **/report** refuses the form.
3. Unblock the user. Reporting works again.
4. Open a test report > Edit or remove > change the title > Save. Then delete it with a reason and look in **Activity log**.
