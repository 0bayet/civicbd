# Supabase setup (Phase 2)

Do these steps once. Nothing here has been run against a live project by the author of the code; the checklist in
`docs/ACCEPTANCE_CHECKLIST.md` tells you how to verify each part yourself.

## 1. Create the project
1. Go to https://supabase.com, create a free project, wait until it is ready.
2. **Project Settings > API**: copy the **Project URL** and the **publishable key** (`sb_publishable_...`; the older `anon` key also works).
   Never use the `service_role` / secret key in this app.

## 2. Add the keys locally
```bash
cp .env.example .env.local     # Windows: copy .env.example .env.local
```
Edit `.env.local`:
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```
Restart `npm run dev` after changing it. (Vite needs the `VITE_` prefix; the `NEXT_PUBLIC_` names from the master prompt apply only to Next.js.)

## 3. Run the migration
Dashboard > **SQL Editor** > New query > paste the whole of
`supabase/migrations/20261113000000_phase2_profiles.sql` > **Run**.
It creates `profiles`, the RLS policies, column-level grants, and the triggers.

## 4. Configure Auth (Dashboard > Authentication)
- **Providers > Email**: enabled. Set **minimum password length** to 8.
- **Sign In / Providers > Confirm email**: your choice.
  - ON (recommended for production): users must click the emailed link. The app shows "Check your email".
  - OFF (easy for testing): users are signed in immediately after registering.
- **URL Configuration**
  - Site URL: `http://localhost:3000` (change to your Vercel URL for production).
  - Redirect URLs: add `http://localhost:3000/**` and `https://YOUR-APP.vercel.app/**`.
  Without this, confirmation and reset links will be rejected.
- The built-in email sender is heavily rate-limited (a few emails per hour). Fine for testing; configure custom SMTP for real use.

## 5. Create the first administrator (trusted process)
There is no admin sign-up page, by design.
1. Register normally on the site with the admin's email.
2. Open `supabase/first_admin.sql`, put the email in, and run it in the **SQL Editor**.
3. The admin logs in; they are sent to `/admin`.

Only someone with access to your Supabase dashboard can do this. API users cannot: the `role` column has no write privilege for them, and a trigger rejects role changes that arrive with a user JWT.

## 6. Deploy on Vercel
Add the same two `VITE_...` variables under Project Settings > Environment Variables, redeploy, and add the Vercel URL to Supabase's Redirect URLs.

## How the security works (so you can explain it)
| Layer | What it does |
| --- | --- |
| Column grants | API users can `UPDATE` only `profiles.full_name`. No `INSERT`, no `DELETE`, nothing for `anon`. |
| RLS policies | A user can `SELECT`/`UPDATE` only the row where `id = auth.uid()`. |
| Trigger `protect_profile_columns` | Rejects changes to `role`/`id`/`created_at` when the request has a user JWT (defence in depth). |
| Trigger `handle_new_user` | Creates the profile with role `user` on sign-up. `SECURITY DEFINER` with a fixed `search_path`; execute revoked from API roles; ignores any `role` in sign-up metadata. |
| Frontend guards | `RequireAuth` / `RequireAdmin` / `GuestOnly`. These give honest navigation only; they are **not** the security boundary. |

The role is always read from `profiles` (RLS-protected). It is never read from `user_metadata`, localStorage, URL parameters or the email address.

## Known limitation: no server-side route checks
This project is a Vite single-page app, so there is no server to check a route before the page loads. Anyone can download the admin page's JavaScript; what protects admin **data** is the database (RLS). In Phase 5 every admin read/write must be backed by RLS policies (or Edge Functions), not by the route guard. When you add admin-wide profile access, use a policy based on a non-recursive helper rather than a subquery on `profiles` inside a `profiles` policy.

## Password reset notes
The app uses the PKCE flow, so the reset link must be opened in the **same browser** that requested it.
