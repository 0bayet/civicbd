# Phase 6, part 3: smart suggestions (duplicate-report hints)

Phases 2 to 5B and Phase 6 parts 1 and 2 must already be working.

## 1. Nothing to run in Supabase
This part needs **no SQL**. It uses the public reports the site already loads. Just install and start the site:

```bash
npm install
npm run dev
```

## 2. What people see
On **/report**, while someone fills in the form, a yellow card appears under "The problem" when similar reports already exist:

- It shows up to 3 reports with their status, number, place, supporters and why they look similar ("Same category", "Similar title", "Same area", "120 m away").
- **Open and support this report** opens that report in a new tab, so the half-written form is not lost.
- **These are different** hides the hints for that set of reports. If the person keeps typing and a different set appears, it shows again.
- The hints never block sending a report. They only help.

## 3. When hints appear
- The title has at least 8 characters, and a category or a location (5+ characters) is filled in.
- The check waits half a second after typing stops.
- Coordinates, when typed, make the match stronger: within 150 m counts most, then 500 m, then 1.5 km.

## 4. Which reports are compared
- Pending, verified and in progress reports.
- Reports resolved in the last 30 days (so people see "this was just fixed").
- Never rejected reports, and never reports resolved long ago.
- A report in a different category is only suggested when the title is very close.

## 5. How the match works
The title and the place are split into words (English and Bangla). Short and filler words are ignored. A score is built from: same category, shared title words, shared place words and distance. Only scores of 0.5 or more are shown, best first, and a tie goes to the report with more supporters.

## 6. Known limits
- Only the first 1000 public reports the site loads are compared.
- It matches words, not meaning: "hole in road" and "pothole" are not linked unless the place or coordinates agree.
- Hints use the public list, so a duplicate that was just rejected or is private is not shown.

## 7. Quick manual test
1. Make sure a public report exists, for example "Deep pothole outside Dhanmondi Lake gate", category Roads, place "Dhanmondi Lake, Dhaka".
2. Open **/report**, type the title "Big pothole at Dhanmondi Lake gate", choose Roads and type the place "Dhanmondi Lake, Dhaka".
3. After a moment the yellow card shows that report. Click it: it opens in a new tab.
4. Click **These are different**: the card disappears. Change the title a lot and a new set can appear.
5. Type a title about something unrelated: no card.
