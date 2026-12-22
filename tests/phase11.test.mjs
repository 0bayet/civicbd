import test from "node:test";
import assert from "node:assert/strict";
import { computeStats, percent, daysBetween } from "../src/lib/statsHelpers.js";
import { heroBadge } from "../src/lib/communityHelpers.js";
import { normalizeTheme, resolveTheme } from "../src/lib/theme.js";

const CATS = [{ id: "roads", shortLabel: "Roads" }, { id: "waste", shortLabel: "Waste" }];
const issue = (over) => ({
  id: String(Math.random()),
  status: "pending",
  category: "roads",
  location: "Dhanmondi, Dhaka",
  createdAt: "2026-12-01T00:00:00Z",
  resolvedAt: null,
  duplicateOf: null,
  ratingCount: 0,
  avgRating: null,
  ...over,
});

test("percent and days handle edge cases", () => {
  assert.equal(percent(1, 0), 0);
  assert.equal(percent(1, 4), 25);
  assert.equal(daysBetween("2026-12-01T00:00:00Z", "2026-12-05T00:00:00Z"), 4);
  assert.equal(daysBetween("2026-12-05T00:00:00Z", "2026-12-01T00:00:00Z"), null);
  assert.equal(daysBetween("bad", "2026-12-01T00:00:00Z"), null);
});

test("stats ignore rejected and duplicate reports", () => {
  const stats = computeStats([
    issue({ status: "resolved", resolvedAt: "2026-12-05T00:00:00Z" }),
    issue({ status: "in_progress" }),
    issue({ status: "rejected" }),
    issue({ status: "verified", duplicateOf: "x" }),
  ], CATS);
  assert.equal(stats.total, 2);
  assert.equal(stats.resolved, 1);
  assert.equal(stats.inProgress, 1);
  assert.equal(stats.rate, 50);
  assert.equal(stats.avgDays, 4);
});

test("stats group by category and division", () => {
  const stats = computeStats([
    issue({ category: "waste", division: "dhaka", status: "resolved", resolvedAt: "2026-12-03T00:00:00Z" }),
    issue({ category: "waste", division: "sylhet" }),
    issue({ category: "roads", division: "dhaka" }),
  ], CATS);
  assert.equal(stats.byCategory[0].id, "waste");
  assert.equal(stats.byCategory[0].total, 2);
  const dhaka = stats.byDivision.find((item) => item.id === "dhaka");
  assert.equal(dhaka.total, 2);
  assert.equal(dhaka.rate, 50);
  assert.equal(stats.byDivision.length, 8);
});

test("empty stats do not crash", () => {
  const stats = computeStats([], CATS);
  assert.equal(stats.total, 0);
  assert.equal(stats.avgDays, null);
  assert.equal(stats.avgRating, null);
});

test("ratings are averaged by count", () => {
  const stats = computeStats([issue({ ratingCount: 1, avgRating: 5 }), issue({ ratingCount: 3, avgRating: 3 })], CATS);
  assert.equal(stats.avgRating, 3.5);
});

test("hero badges map tiers to names", () => {
  assert.equal(heroBadge("gold").label, "Gold Guardian");
  assert.equal(heroBadge("star").label, "Rising Star");
  assert.equal(heroBadge("nope"), null);
  assert.equal(heroBadge(undefined), null);
});

test("theme choice falls back to the system setting", () => {
  assert.equal(normalizeTheme("dark"), "dark");
  assert.equal(normalizeTheme("blue"), "");
  assert.equal(resolveTheme("", true), "dark");
  assert.equal(resolveTheme("", false), "light");
  assert.equal(resolveTheme("light", true), "light");
});

import { levelFor, shiftMonth, monthLabel, currentMonth } from "../src/lib/civicHelpers.js";
import { shareHeadline } from "../src/lib/shareCard.js";

test("levels follow points", () => {
  assert.equal(levelFor(0).name, "Newcomer");
  assert.equal(levelFor(24).name, "Newcomer");
  assert.equal(levelFor(25).name, "Neighbour");
  assert.equal(levelFor(300).name, "Civic Hero");
  assert.equal(levelFor(300).next, null);
  assert.equal(levelFor(50).progress, 50);
  assert.equal(levelFor(50).toNext, 25);
  assert.equal(levelFor(-5).id, 0);
  assert.equal(levelFor("x").id, 0);
});

test("months shift and format", () => {
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("bad", 1), "bad");
  assert.equal(monthLabel("2026-12"), "December 2026");
  assert.equal(currentMonth(new Date(2026, 11, 5)), "2026-12");
});

test("share headline", () => {
  assert.equal(shareHeadline({ status: "resolved", days: 4 }), "Fixed in 4 days");
  assert.equal(shareHeadline({ status: "resolved", days: 1 }), "Fixed in 1 day");
  assert.equal(shareHeadline({ status: "resolved", days: null }), "Fixed");
  assert.equal(shareHeadline({ status: "pending", statusLabel: "Pending" }), "Pending");
});
