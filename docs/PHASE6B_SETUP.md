# Phase 6, part 2: notifications

Phases 2 to 5B and Phase 6 part 1 must already be working.

## 1. Run the SQL (required before using the new site)
Supabase > **SQL Editor** > New query > paste ALL of
`supabase/migrations/20261207000000_phase6b_notifications.sql` > **Run**.
Expected: "Success. No rows returned". Safe to run twice.

Run it BEFORE opening the new site. The bell and the Notifications page read a new `notifications` table and show an error until the SQL has run.

Then paste `supabase/tests/phase6b_rls_tests.sql` into a new query and run it (choose **Run without RLS** if asked). Every row must say **PASS**.

## 2. What people see
- A **bell** in the header (signed-in people only) with a red number for unread notifications ("9+" above nine). It updates every minute, and when you come back to the tab.
- The same count on the **Notifications** tab of the dashboard, and in the mobile menu.
- **/notifications** lists the newest notifications first, 20 at a time ("Show older" loads more).
  - Click a notification to open it. It is marked read automatically.
  - **Mark read** for one, **Mark all as read**, remove one with the X, **Clear read** removes every read one.

## 3. Who is notified, and when
| Event | Who gets it | Opens |
| --- | --- | --- |
| An administrator changes the status of a report (verify, reject, in progress, resolve, back to pending, including bulk changes) | The person who reported it, with the admin's message if there is one | My report page |
| Someone else comments on a report | The person who reported it | The public report |
| An administrator blocks or unblocks an account | That account, with the reason when blocked | Dashboard |

Nobody is notified about their own actions: a comment on your own report sends nothing.

## 4. Safety rules built into the database
- Notifications are created only by the database itself. Nobody can write one from the website or the API, and the helper function cannot be called from outside.
- You can only read, mark as read and delete your own. The only column you can change is "read".
- Each person keeps their newest 100 notifications. Older ones are deleted automatically.
- Deleting a report deletes its notifications.
- A rejection reason written by an administrator reaches only the reporter, in their notification and their report history.

## 5. Known limits
- There are no emails or phone pushes. The bell checks every 60 seconds, so a new notification can take up to a minute to show.
- Notifications are in English. Bangla comes in the language part of Phase 6.
- Status changes made directly in the Supabase SQL Editor (not through the admin dashboard) are also notified, as long as the change is recorded in the report history.

## 6. Quick manual test
1. Sign in as a normal user and submit a report. No notification yet.
2. Sign in as administrator, open that report, verify it with a message.
3. Back as the normal user: within a minute the bell shows 1 (or refresh the page). Open **Notifications**: "Your report CBD-xxxxx is now verified" with the message.
4. Click it: it opens your report and the bell goes back to 0.
5. As another user, comment on the report. The owner gets "New comment on your report".
6. Block the owner from **Users** and unblock them. They get a restricted notice and a restored notice.
