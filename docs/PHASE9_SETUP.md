# Phase 9: Shared community, tags and Bangla / English

## Step 1: run the SQL (3 files, in this order)
Supabase, then SQL Editor, then New query. Paste each file fully and press Run. All of them are safe to run again.
1. `supabase/migrations/20261209000000_phase8_community.sql`
2. `supabase/migrations/20261210000000_phase8b_likes.sql`
3. `supabase/migrations/20261211000000_phase9_shared_community.sql`

If you already ran 1 and 2 before, run only file 3. Run all of this before opening the new site.
File 3 removes the division rooms. Old messages are kept and keep their division as a tag. Replies lose their tag.

## Step 2 (optional): run the checks
Paste `supabase/tests/phase9_rls_tests.sql` and Run. Every row should say PASS. Everything is rolled back, so no data is kept.

## How the community works now
- One shared feed at /community. Everyone sees every message.
- Tags: a message can have a division tag (8 divisions) and an issue tag (the same categories reports use). Click a tag, or use the two filters, to narrow the feed. /community?division=dhaka&category=roads works as a link.
- Logged-in, non-blocked people can post (1 to 1000 characters, no links), reply (one level, no tags on replies), Upvote (not their own message), Like or Dislike, and Report.
- 3 different reports hide a message automatically. Limit: 20 messages per hour.
- Sort: Latest or Top (most upvotes). Pinned messages stay at the top.
- Report page: "Discuss in the community" opens the feed already filtered with that report's division and category. The community page has "Report an issue" and "Browse reports" buttons.
- Admins post normal messages (shown as CivicBD team). On any message they can Pin (3 pinned in total), Hide (reason needed), or Remove (reason needed). The Community tab in the admin dashboard lists reported, hidden, pinned and recent messages. Every action goes to the Activity log.

## Bangla / English
- The language button is in the top bar and in the phone menu. The choice is remembered in the browser.
- Menus, pages, forms, buttons, errors and admin screens are translated by a dictionary in `src/i18n/`. Anything not in the dictionary stays in English: text people write (messages, comments, report titles and descriptions), the 64 district names on the map, and sample stories.
- To translate more text, add `"English text": "Bangla text"` to a file in `src/i18n/` (for example `bnMore.js`).
