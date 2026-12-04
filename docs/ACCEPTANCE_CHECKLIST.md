# Phase 1 + Phase 2 acceptance checklist

Legend: **[done-local]** verified by the author without Supabase · **[needs-live]** can only be verified by you with a real Supabase project · **[not-run]** code exists but nothing has been executed.
Tick the boxes yourself as you test.

## A. Local, no Supabase required
- [ ] `npm install` then `npm run build` succeeds  **[not-run]** (sandbox had no npm access)
- [ ] `npm test` passes (redirect rules, error messages, validators)  **[done-local: 4/4 passed]**
- [ ] All source files parse and all local imports resolve (esbuild)  **[done-local]**
- [ ] Site opens with no `.env.local`: public pages work; Login/Register show "Accounts are not configured"  **[not-run]**
- [ ] Phase 1: issue search, filters, sorting, paging, details page, report form validation and image preview still work  **[not-run: unchanged code]**
- [ ] Responsive check at 320 / 375 / 768 / 1024 / 1440 px  **[not-run]**

## B. Needs a live Supabase project
### Setup
- [ ] Migration ran with no errors
- [ ] Run `supabase/tests/rls_tests.sql`: all lines print PASS (T1–T8)
### Registration / login
- [ ] Register new user -> profile row exists with `role = user`
- [ ] Register same email again -> "already exists" message
- [ ] With confirmation ON: "Check your email" shown; login before confirming -> "email not confirmed" message
- [ ] Wrong password -> "email or password is not correct"
- [ ] Login as user -> lands on `/dashboard`
- [ ] Logout from header -> back to home, `/dashboard` redirects to `/login`
- [ ] Refresh page while logged in -> still logged in (session persistence)
- [ ] Offline login attempt -> network error message, no crash
- [ ] Double-click "Log in" -> only one request (button disabled)
### Password reset
- [ ] Forgot password -> generic "check your email" message (same for unknown email)
- [ ] Reset link opens `/reset-password` form; new password works; old one does not
- [ ] Opening `/reset-password` directly shows "link is not valid"
### Roles and protection
- [ ] Logged out: `/dashboard`, `/profile`, `/admin` -> redirect to `/login`
- [ ] Normal user at `/admin` -> "Not authorised"; no Admin link in header/menu
- [ ] First admin assigned via `first_admin.sql` -> login goes to `/admin`
- [ ] User opens browser console and runs `await supabase...update({role:'admin'})` (copy the app's client from DevTools or use the REST API with their JWT) -> **denied**
- [ ] User tries `PATCH /rest/v1/profiles?id=eq.<other id>` -> 0 rows changed
- [ ] Anonymous `GET /rest/v1/profiles` -> denied / empty
- [ ] Profile page saves a new name; role and email fields are read-only

## C. Not done on purpose (later phases)
Real report creation, My Reports, image upload (Phase 3) · live public stats and Leaflet picker (Phase 4) · admin moderation (Phase 5) · votes, comments, notifications, Bangla (Phase 6).

---
# Phase 3 checklist (real reports)

## Already checked by the author
- [x] Phase 3 SQL runs without errors and can be run twice  **[done-local: checked on a local Postgres 16 with a mock of Supabase's roles/auth/storage, NOT on a real Supabase project]**
- [x] `supabase/tests/phase3_rls_tests.sql`: 15/15 PASS and `rls_tests.sql`: 8/8 PASS on that local mock  **[done-local]**
- [x] Status-history trigger records later status changes (checked on the local mock)  **[done-local]**
- [x] `npm test`: 12/12 pass (references, id check, image type detection, row building, error messages, counts)  **[done-local]**
- [x] All 90 source files parse and every import resolves (esbuild)  **[done-local]**
- [ ] `npm run build` succeeds  **[not-run: no npm access in the sandbox; Phase 2 built fine on your computer]**

## You must check (needs the real Supabase project)
- [ ] Phase 3 migration runs in your SQL Editor with Success
- [ ] `phase3_rls_tests.sql` shows 15 PASS in your project (the storage rows S1/S2 matter most; real Supabase storage differs from my mock)
- [ ] Logged out: opening `/report` sends you to login, and back to `/report` after login
- [ ] Submit a report without a photo: success screen with a CBD-xxxxx reference
- [ ] Submit a report with a JPG/PNG/WebP photo: photo appears in Storage > report-images under your user id folder
- [ ] Rename a text file to `fake.jpg` and try to upload it: refused with "not a real JPG, PNG or WebP image"
- [ ] Photo over 5 MB: refused
- [ ] My reports lists only your reports; status filter works; empty state shows for a new account
- [ ] Report detail shows photo, description, location and status history (one "Reported" entry)
- [ ] `/my-reports/not-a-real-id` shows the not-found page
- [ ] A second account cannot open the first account's `/my-reports/<id>` (not-found page)
- [ ] Dashboard counts match My reports
- [ ] Double-click Submit: only one report is created
- [ ] Turn off the internet and submit: friendly network message, nothing broken

## Phase 5: admin dashboard (needs a live Supabase project)
- [ ] Phase 5 migration ran with no errors; `supabase/tests/phase5_rls_tests.sql` prints PASS on every row
- [ ] Admin opens `/admin`: stat cards show real counts; review queue defaults to Pending
- [ ] Status, category filters and search (title, place, CBD-00042) work; Reset restores the defaults
- [ ] Open a report: photo, description, reporter name and history are shown
- [ ] Verify a report with a message: the reporter sees the new status and message in My reports
- [ ] Reject with no reason: blocked. Reject with a reason: report disappears from public lists and map
- [ ] Mark resolved with a resolution photo: photo shows on the public report and for the reporter
- [ ] Non-image file renamed to .jpg as a resolution photo: refused
- [ ] Add a private note: visible to the admin only; the reporter never sees it
- [ ] Insights tab: totals, daily chart (7 / 30 / 90 days), category bars, average time to resolve, recent activity
- [ ] Normal user at `/admin` and `/admin/reports/<id>`: "Not authorised"; direct API calls to `admin_set_report_status` are denied
- [ ] Double-clicking Save status makes only one change (button disabled while saving)

## Phase 6, part 1: votes and comments (needs a live Supabase project)
- [ ] Phase 6A migration ran with no errors; `supabase/tests/phase6a_rls_tests.sql` prints PASS on every row
- [ ] A public report shows the Community comments card; guests see "Log in to comment"
- [ ] A signed-in user posts a comment and sees it at once with a short name
- [ ] A comment with a link, a one-character comment and a 501-character comment are all refused with clear messages
- [ ] The counter shows 0/500 to 500/500 and the Post button is disabled while posting
- [ ] A user deletes their own comment after confirming; they have no Report button on their own comment
- [ ] Reporting a comment twice from the same account counts once; three different accounts hide it
- [ ] A hidden comment disappears from the public page
- [ ] Admin > Comments: Reported, Hidden and All filters work; Hide, Restore and Delete work and show up in the Activity log
- [ ] A blocked user sees a restriction notice instead of the comment form and cannot report comments
- [ ] A support can be given once per report and taken back; the count updates
- [ ] Rejected reports show no comments and refuse new ones

## Phase 6, part 2: notifications (needs a live Supabase project)
- [ ] Phase 6B migration ran with no errors; `supabase/tests/phase6b_rls_tests.sql` prints PASS on every row
- [ ] Guests see no bell; signed-in people see it in the header, with no number when nothing is unread
- [ ] An admin changing a status gives the reporter a notification with the admin's message
- [ ] The bell number updates within a minute and when returning to the browser tab; "9+" above nine
- [ ] Clicking a notification opens the right page and marks it read
- [ ] Mark read, Mark all as read, remove one and Clear read all work and the bell stays in step
- [ ] Someone else's comment notifies the owner; the owner's own comment does not
- [ ] Blocking and unblocking a user sends them a notification; blocked users can still read notifications
- [ ] Bulk status changes notify every affected reporter
- [ ] Another user cannot see, change or delete your notifications
- [ ] "Show older" loads the next 20; only the newest 100 are kept
- [ ] Notifications page shows clear empty, loading and error states with a Try again button

## Phase 6, part 3: smart suggestions
- [ ] On /report, typing a title like an existing report with its category and place shows the yellow "similar report" card
- [ ] The card lists at most 3 reports with status, number, place, supporters and the reasons
- [ ] "Open and support this report" opens a new tab and the form keeps what was typed
- [ ] "These are different" hides the card; a clearly different title can show a new set
- [ ] An unrelated title shows no card; a short title (under 8 characters) shows no card
- [ ] Typing coordinates near an existing report makes it appear, with "m away"
- [ ] Rejected reports and reports resolved long ago are never suggested
- [ ] The report can still be sent while the card is showing
