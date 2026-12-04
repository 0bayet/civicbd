# Phase 6, part 1: votes and comments

Phases 2, 3, 4, 5 and 5B must already be working (this needs the Phase 5B SQL, because it uses the block check and the activity log).

## 1. Run the SQL (required before using the new site)
Supabase > **SQL Editor** > New query > paste ALL of
`supabase/migrations/20261206000000_phase6a_comments.sql` > **Run**.
Expected: "Success. No rows returned". Safe to run twice.

Run it BEFORE opening the new site. Report pages read a new `public_comments` view and show "Comments could not be loaded" until the SQL has run.

Then paste `supabase/tests/phase6a_rls_tests.sql` into a new query and run it (choose **Run without RLS** if asked). Every row must say **PASS**.

## 2. Votes (supporting a report)
- One support per signed-in person per report. A second attempt is refused by the database, not only by the button.
- Rejected reports cannot be supported. Blocked users cannot support (Phase 5B).
- A person can take their support back at any time.

## 3. Comments
Open any public report (`/issues/:id`). The **Community comments** card is at the bottom.

- Anyone can read comments. Only signed-in people who are not blocked can write.
- A comment is 2 to 500 characters. Links (`http://`, `https://`, `www.`) are not allowed.
- At most 10 comments per person per hour.
- Names are shown short (for example "Nusrat J."). Administrators show a "CivicBD team" badge.
- You can delete your own comment (asks for confirmation).
- You can **Report** someone else's comment, once. When 3 different people report the same comment it is hidden automatically.
- A hidden comment is removed from the public page. Its author can no longer see it on the page either, and only administrators can read it.
- Comments are never shown on rejected reports. Deleting a report deletes its comments.

## 4. Moderation (administrators)
Open **/admin** > **Comments**.

- **Reported by people**: visible comments that at least one person reported (default).
- **Hidden**: comments hidden automatically or by an administrator.
- **All comments**.
- **Hide** (optional reason), **Restore** (clears the reports so it starts clean), **Delete** (permanent, optional reason).
- Every hide, restore and delete is written to the **Activity log** with who did it.
- The author's name is shown with "(blocked)" if they are blocked. Use **Users** to block someone.

## 5. Safety rules built into the database
- Nobody can write a comment as someone else, choose a comment status, or write a report flag directly.
- Only administrators can read the full comments table, the flags, or moderate. The public only sees the safe `public_comments` view (no user ids, no emails).
- A blocked user cannot comment or report comments, even by calling the database directly.
- Hiding a button or a page is not the security. Every rule is checked again inside the database.

## 6. Known limits
- Comments cannot be edited. Delete and write a new one.
- There is no word filter. The community reports and administrators decide.
- Comment notifications to the report owner come in the next Phase 6 part.

## 7. Quick manual test
1. Sign in as a normal user, open a public report, post a comment. It appears at once.
2. Try a comment with `www.example.com`: it is refused with a clear message.
3. Sign in as three other users and report that comment. After the third report it disappears.
4. Sign in as administrator > **Comments** > **Hidden**: it is there. Restore it and it is public again.
5. Block a test user (Users tab). They can still read comments but the form is replaced by a restriction notice.
