# Code guide

## Reading order

1. `index.html` and `src/main.jsx`: how the page starts and where React is attached.
2. `src/App.jsx`: every URL and the page it shows.
3. `src/components/layout/Layout.jsx`: the frame (top bar, navbar, footer) around every page.
4. `src/data/`: all the sample data. Plain JavaScript arrays and objects.
5. `src/components/ui/`: small reusable pieces (Button, Alert, badges, FormField).
6. `src/pages/HomePage.jsx`, then `src/components/home/`: a big page built from small sections.
7. `src/components/issues/IssueCard.jsx`, then `IssuesExplorer.jsx`: lists, search, filters, sorting.
8. `src/lib/validators.js`, then `src/components/forms/ReportForm.jsx`: form validation.
9. `src/pages/IssueDetailPage.jsx` and `IssueActions.jsx`: a page that depends on the URL.
10. `src/styles/tokens.css`, then `components.css`: colours, spacing and shared styles.
11. `src/components/layout/Layout.jsx` and `Navbar.jsx`: the page frame and top navbar. `src/components/home/LiveMap.jsx`: the map.

## Main ideas

- **Component:** a function that returns a piece of the page, for example `IssueCard`. It is written once and used many times.
- **JSX:** HTML-like syntax inside JavaScript.
- **Props:** values passed into a component, for example `<IssueCard issue={issue} />`.
- **State (`useState`):** a value that React remembers. When it changes, the screen updates. Examples: the search text, whether the menu is open.
- **`useEffect`:** code that runs after the screen is drawn, for example loading data.
- **`useMemo`:** remembers a calculated value (the filtered list) until its inputs change.
- **Routing:** `App.jsx` maps each URL to a page component. `/issues/:id` reads the id with `useParams`.
- **Validation:** `validators.js` returns an object of error messages. `ReportForm` shows each message under its field.

## Likely questions

- **Why is there no backend?** Phase 1 is the frontend only. The data comes from `src/data`. `src/lib/issuesApi.js` is the single place a real data call will replace.
- **What does Vite do?** It runs the development server and turns the React code into files a browser understands. No Vite code is written in the project.
- **Why reusable components?** One `Button` is used everywhere, so a design change is made in one file.
- **How does search work?** `IssuesExplorer` filters the list in a `useMemo` using the search text, category and status.

## Phase 5 (admin dashboard) reading order

1. `supabase/migrations/20261204000000_phase5_admin.sql`: `is_admin()`, admin read policies, `admin_notes`, `admin_set_report_status()`, `admin_insights()`.
2. `src/lib/adminHelpers.js` (pure rules, tested in `tests/phase5.test.mjs`), then `src/lib/adminReports.js` (the Supabase calls).
3. `src/pages/AdminPage.jsx` with `components/admin/AdminQueue.jsx` and `AdminInsights.jsx`.
4. `src/pages/AdminReportPage.jsx` with `components/admin/StatusPanel.jsx` and `AdminNotes.jsx`.
- **Why can't the browser just update `reports.status`?** Users have no UPDATE right at all. Only the `admin_set_report_status` function can change a status, and it checks the caller is an admin.

## Phase 7 map of the code
* `lib/geo.js` (+ generated `data/bdGeo.js`): `locate(lat, lng)`; lazy-loaded.
* `lib/resolution.js`, `resolutionHelpers.js`, `components/issues/ResolutionVerification.jsx`: Before/After, confirm, reopen, rating.
* `lib/alerts.js`, `alertHelpers.js`, `components/dashboard/NearbyAlertSettings.jsx`: nearby alerts.
* `components/forms/LocationPicker.jsx`: shared map picker (report form, alert settings).
* `lib/duplicates.js`, `duplicateApi.js`, `components/forms/SimilarReports.jsx`, `components/issues/DuplicatePanel.jsx`, `components/admin/AdminDuplicates.jsx`.
* `components/home/LiveMap.jsx`: clustering, filters (props), Locate me.
* `styles/phase7.css`: styles for all of the above.
