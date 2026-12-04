import test from "node:test";
import assert from "node:assert/strict";
import {
  MIN_SCORE,
  tokenize,
  overlap,
  parseCoordinate,
  distanceMeters,
  distanceScore,
  formatDistance,
  isDraftReady,
  scoreIssue,
  findSimilarReports,
  suggestionKey,
} from "../src/lib/duplicates.js";

const NOW = new Date("2026-12-04T12:00:00Z").getTime();

const issues = [
  { id: "a", title: "Deep pothole outside Dhanmondi Lake gate", category: "roads", status: "pending", location: "Road 12, Dhanmondi Lake, Dhaka", lat: 23.7461, lng: 90.3742, supporters: 12, date: "2026-11-30" },
  { id: "b", title: "Broken streetlight on Mirpur 10 circle", category: "streetlight", status: "verified", location: "Mirpur 10, Dhaka", lat: 23.8069, lng: 90.3687, supporters: 3, date: "2026-11-20" },
  { id: "c", title: "Pothole near Dhanmondi Lake entrance", category: "roads", status: "resolved", location: "Dhanmondi Lake, Dhaka", lat: 23.7462, lng: 90.3743, supporters: 5, date: "2026-10-01", updatedAt: "2026-10-05T00:00:00Z" },
  { id: "d", title: "Pothole near Dhanmondi Lake side road", category: "roads", status: "rejected", location: "Dhanmondi Lake, Dhaka", lat: 23.7461, lng: 90.3742, supporters: 0, date: "2026-11-25" },
  { id: "e", title: "Dhanmondi Lake pothole just fixed", category: "roads", status: "resolved", location: "Dhanmondi Lake, Dhaka", lat: 23.7461, lng: 90.3742, supporters: 9, date: "2026-11-20", updatedAt: "2026-11-25T00:00:00Z" },
];

test("tokens drop short and filler words", () => {
  assert.deepEqual(tokenize("The big POTHOLE near the Lake!"), ["pothole", "lake"]);
  assert.deepEqual(tokenize(""), []);
  assert.deepEqual(tokenize(null), []);
  assert.deepEqual(tokenize("pothole pothole"), ["pothole"]);
  assert.ok(tokenize("ধানমন্ডি লেকের সামনে গর্ত").length >= 3);
});

test("overlap is the shared share of the shorter list", () => {
  assert.equal(overlap([], ["a"]), 0);
  assert.equal(overlap(["abc"], ["abc", "def"]), 1);
  assert.equal(overlap(["abc", "def"], ["abc", "xyz", "uvw"]), 0.5);
});

test("coordinates and distance", () => {
  assert.equal(parseCoordinate(""), null);
  assert.equal(parseCoordinate("  "), null);
  assert.equal(parseCoordinate("abc"), null);
  assert.equal(parseCoordinate(null), null);
  assert.equal(parseCoordinate("23.7461"), 23.7461);
  const meters = distanceMeters(23.7461, 90.3742, 23.7471, 90.3742);
  assert.ok(meters > 100 && meters < 125);
  assert.equal(Math.round(distanceMeters(23.7, 90.3, 23.7, 90.3)), 0);
  assert.equal(distanceScore(100), 0.4);
  assert.equal(distanceScore(300), 0.25);
  assert.equal(distanceScore(1000), 0.1);
  assert.equal(distanceScore(5000), 0);
  assert.equal(distanceScore(null), 0);
  assert.equal(formatDistance(120), "120 m away");
  assert.equal(formatDistance(3), "10 m away");
  assert.equal(formatDistance(1800), "1.8 km away");
});

test("hints only start when the draft has enough to compare", () => {
  assert.equal(isDraftReady({ title: "Pothole", category: "roads" }), false);
  assert.equal(isDraftReady({ title: "Deep pothole by the gate", category: "" , location: "" }), false);
  assert.equal(isDraftReady({ title: "Deep pothole by the gate", category: "roads" }), true);
  assert.equal(isDraftReady({ title: "Deep pothole by the gate", location: "Road 12, Dhaka" }), true);
  assert.equal(isDraftReady(null), false);
});

test("a near-duplicate is found and ranked first", () => {
  const draft = { title: "Big pothole at Dhanmondi Lake gate", category: "roads", location: "Dhanmondi Lake, Dhaka", latitude: "23.7462", longitude: "90.3743" };
  const found = findSimilarReports(draft, issues, { now: NOW });
  assert.equal(found[0].issue.id, "a");
  assert.ok(found[0].score >= MIN_SCORE);
  assert.ok(found[0].reasons.includes("Same category"));
  assert.ok(found[0].reasons.some((reason) => /m away/.test(reason)));
});

test("rejected and long-resolved reports are never suggested, recent fixes are", () => {
  const draft = { title: "Pothole at Dhanmondi Lake gate again", category: "roads", location: "Dhanmondi Lake, Dhaka", latitude: "23.7461", longitude: "90.3742" };
  const ids = findSimilarReports(draft, issues, { now: NOW }).map((item) => item.issue.id);
  assert.ok(!ids.includes("d"));
  assert.ok(!ids.includes("c"));
  assert.ok(ids.includes("e"));
});

test("unrelated reports and other categories are left out", () => {
  const draft = { title: "Overflowing garbage bin at the market", category: "waste", location: "Zindabazar, Sylhet" };
  assert.deepEqual(findSimilarReports(draft, issues, { now: NOW }), []);
  const mismatch = { title: "Broken streetlight near Dhanmondi", category: "roads", location: "Mirpur 10, Dhaka" };
  const ids = findSimilarReports(mismatch, issues, { now: NOW }).map((item) => item.issue.id);
  assert.ok(!ids.includes("b"));
});

test("the same title in another category still counts when it is very close", () => {
  const draft = { title: "Broken streetlight on Mirpur 10 circle", category: "other", location: "Mirpur 10, Dhaka" };
  const ids = findSimilarReports(draft, issues, { now: NOW }).map((item) => item.issue.id);
  assert.ok(ids.includes("b"));
});

test("limit, ignore list and bad input", () => {
  const many = Array.from({ length: 8 }, (_, index) => ({
    id: `x${index}`, title: "Deep pothole at Dhanmondi Lake gate", category: "roads", status: "pending",
    location: "Dhanmondi Lake, Dhaka", lat: 23.7461, lng: 90.3742, supporters: index, date: "2026-11-30",
  }));
  const draft = { title: "Deep pothole at Dhanmondi Lake gate", category: "roads", location: "Dhanmondi Lake, Dhaka" };
  const found = findSimilarReports(draft, many, { now: NOW });
  assert.equal(found.length, 3);
  assert.equal(found[0].issue.id, "x7");
  assert.equal(findSimilarReports(draft, many, { now: NOW, ignoreIds: ["x7"] })[0].issue.id, "x6");
  assert.deepEqual(findSimilarReports(draft, null), []);
  assert.deepEqual(findSimilarReports({ title: "short" }, many), []);
  assert.equal(suggestionKey(found), "x7|x6|x5");
  assert.equal(suggestionKey([]), "");
});

test("scoring survives reports without coordinates", () => {
  const result = scoreIssue(
    { title: "Pothole Dhanmondi Lake", category: "roads", location: "Dhanmondi Lake", latitude: "", longitude: "" },
    { title: "Pothole Dhanmondi Lake gate", category: "roads", location: "Dhanmondi", lat: null, lng: null }
  );
  assert.ok(result.score > 0);
  assert.equal(result.meters, null);
  assert.equal(scoreIssue({ title: "Totally different words", category: "roads" }, issues[0]).score, 0);
});
