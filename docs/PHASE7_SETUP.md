# Phase 7: verification, ratings, nearby alerts, location checks, map and duplicates

## 1. Database
Run `supabase/migrations/20261208000000_phase7_verification_alerts_geo.sql` in the Supabase SQL editor
**after** `20261207000000_phase6b_notifications.sql`. It is safe to run once on an existing project.

It adds: resolution records and the confirm / reopen / rate functions, `resolution_feedback`,
`alert_preferences` plus the nearby-alert trigger, `bd_districts` / `bd_border_points` (district and border
data) with a check on every new report, `report_duplicates` with its link, dispute and review functions,
and the extra numbers in `admin_insights`. Existing resolved reports are backfilled as "awaiting
confirmation". Nothing is deleted.

Optional checks: run `supabase/tests/phase7_rls_tests.sql` in a scratch database (106 checks).

## 2. App
```
npm install        # adds leaflet.markercluster
npm test           # includes tests/phase7.test.mjs
npm run build
```

## 3. What changed for people
* **Resolving (admin):** a report can only be marked Resolved with an after photo and a description of what
  was done. Bulk "Resolved" is removed; open each report.
* **Reporter:** sees Before/After, then "Yes, it is fixed" or "Not fixed, reopen" (reason of 10+ characters).
  A reopened report goes back to *In progress* and shows a "Reopened" badge. Limits: 3 reopens, within 30 days
  of the fix.
* **Rating:** the reporter and anyone who supported the report can give 1-5 stars and optional feedback, once
  per report, editable while the report is resolved. The public sees only the average and distribution;
  comments are visible to the author and administrators.
* **Nearby alerts:** Notifications page -> *Nearby issue alerts*. Choose a spot (GPS or map), 1/3/5 km and
  categories. One notification per report per person; your own reports never alert you.
* **Location:** the report form has a map picker and "Use my location". District and division are detected
  automatically. A pin more than 5 km outside Bangladesh blocks the report (the database enforces it too);
  within 5 km it is accepted with a warning.
* **Map:** clusters, status and category filters, "Locate me", and a Bangladesh-wide default view (the home
  card still zooms to Dhaka). Confirmed duplicates are not pinned.
* **Duplicates:** matches use title similarity, category and GPS distance, with status and match %. People can
  support the existing report or mark a match "Not the same issue". Admins confirm or dismiss links (report page
  panel or the *Duplicates* tab) and can link by reference number. Confirmed duplicates stay visible and show
  a link to the original.
* **Admin Insights:** satisfaction rate (4-5 star ratings / all ratings x 100), average, star distribution,
  low-rated and reopened reports, waiting-for-confirmation count, unresolved issues per district,
  open duplicate matches.

## 4. Attribution
District and border outlines come from geoBoundaries (CC BY 4.0, source: Bangladesh Bureau of Statistics /
OCHA ROAP). The report map credits it. Regenerate the data with `node scripts/build-geo.mjs <adm2.geojson> <adm0.geojson>`.
