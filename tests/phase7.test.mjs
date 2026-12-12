import test from "node:test";
import assert from "node:assert/strict";
import { locate, warningFor, areaLabel, parseLatLng } from "../src/lib/geo.js";
import { findSimilarReports, buildMatchPayload, confidenceOf, scoreIssue } from "../src/lib/duplicates.js";
import {
  validateRating, validateReopenReason, verificationLabel, reopenedLabel, canCompare, formatAverage,
  ratingSummary, distributionBars, satisfactionRate,
} from "../src/lib/resolutionHelpers.js";
import { ALERT_RADII, emptyAlertForm, toggleCategory, alertRowFromForm, validateAlertForm } from "../src/lib/alertHelpers.js";
import { validateStatusChange, canBulkChange } from "../src/lib/adminHelpers.js";
import { validateReport } from "../src/lib/validators.js";

test("locate finds the district and division of known places", () => {
  const dhaka = locate(23.7461, 90.3742);
  assert.equal(dhaka.status, "inside");
  assert.equal(dhaka.district.id, "dhaka");
  assert.equal(dhaka.division, "dhaka");
  assert.equal(locate("22.3569", "91.7832").division, "chattogram");
  assert.equal(locate(24.8949, 91.8687).division, "sylhet");
  assert.match(areaLabel(dhaka), /Dhaka district/);
});

test("locate rejects bad and foreign coordinates", () => {
  assert.equal(locate("abc", "90").status, "invalid");
  assert.equal(locate("", "").status, "invalid");
  assert.equal(locate(95, 90).status, "invalid");
  const delhi = locate(28.61, 77.21);
  assert.equal(delhi.status, "outside");
  assert.match(warningFor(delhi), /outside Bangladesh/);
  const kolkata = locate(22.57, 88.36);
  assert.equal(kolkata.status, "outside");
  assert.equal(parseLatLng("1", "x"), null);
});

test("title similarity, category and distance drive duplicate matches", () => {
  const issue = { id: "a", title: "Large pothole on Road 12", category: "roads", status: "pending", location: "Road 12 Dhanmondi", lat: 23.7461, lng: 90.3742, supporters: 2 };
  const far = { id: "b", title: "Large pothole on Road 12", category: "roads", status: "pending", location: "Sylhet", lat: 24.9, lng: 91.87 };
  const other = { id: "c", title: "Broken streetlight", category: "streetlight", status: "pending", location: "Elsewhere", lat: 23.7461, lng: 90.3742 };
  const draft = { title: "Large pothole at Road 12", category: "roads", location: "Road 12 Dhanmondi", latitude: "23.7462", longitude: "90.3743" };
  const found = findSimilarReports(draft, [issue, far, other]);
  assert.equal(found[0].issue.id, "a");
  assert.ok(found[0].percent >= 50);
  assert.ok(!found.some((item) => item.issue.id === "c"));
  assert.ok(scoreIssue(draft, issue).score > scoreIssue(draft, far).score);
  assert.equal(confidenceOf(0.9).confidence, "high");
});

test("confirmed duplicates are not offered again and disputes go into the payload", () => {
  const original = { id: "a", title: "Large pothole on Road 12", category: "roads", status: "pending", location: "Road 12", lat: 23.7, lng: 90.3 };
  const dup = { ...original, id: "d", duplicateOf: "a" };
  const draft = { title: "Large pothole on Road 12", category: "roads", location: "Road 12", latitude: "23.7", longitude: "90.3" };
  assert.deepEqual(findSimilarReports(draft, [dup]), []);
  const items = findSimilarReports(draft, [original]);
  const payload = buildMatchPayload(items, { a: "different street" });
  assert.equal(payload[0].original_id, "a");
  assert.equal(payload[0].disputed, true);
  assert.equal(payload[0].reason, "different street");
  assert.equal(buildMatchPayload(items, {})[0].disputed, false);
});

test("rating and reopen validation", () => {
  assert.equal(validateRating(5, ""), "");
  assert.notEqual(validateRating(0), "");
  assert.notEqual(validateRating(6), "");
  assert.notEqual(validateRating(3.5), "");
  assert.notEqual(validateRating(4, "see http://spam.example"), "");
  assert.notEqual(validateReopenReason("short"), "");
  assert.equal(validateReopenReason("The hole is still there"), "");
});

test("resolution labels and rating maths", () => {
  assert.equal(verificationLabel({ status: "pending", verification: "awaiting" }), "");
  assert.match(verificationLabel({ status: "resolved", verification: "confirmed" }), /confirmed/);
  assert.equal(reopenedLabel(0), "");
  assert.equal(reopenedLabel(1), "Reopened once");
  assert.equal(reopenedLabel(2), "Reopened 2 times");
  assert.equal(canCompare({ status: "resolved", photo: "x", afterPhoto: "y" }), true);
  assert.equal(canCompare({ status: "resolved", photo: "", afterPhoto: "y" }), false);
  assert.equal(formatAverage(4.25), "4.3");
  assert.equal(formatAverage(null), "–");
  assert.equal(ratingSummary(null, 0), "No ratings yet");
  const dist = { 1: 1, 2: 0, 3: 1, 4: 2, 5: 6 };
  assert.equal(satisfactionRate(dist), 80);
  assert.equal(satisfactionRate({}), null);
  assert.equal(distributionBars(dist)[0].percent, 100);
});

test("alert form helpers", () => {
  assert.deepEqual(ALERT_RADII, [1, 3, 5]);
  const form = { ...emptyAlertForm(), latitude: "23.7", longitude: "90.4", radius: 5 };
  assert.equal(validateAlertForm(form), "");
  assert.notEqual(validateAlertForm({ ...form, radius: 2 }), "");
  assert.notEqual(validateAlertForm({ ...form, latitude: "" }), "");
  assert.notEqual(validateAlertForm(form, { status: "outside" }), "");
  assert.deepEqual(toggleCategory(["roads"], "waste"), ["roads", "waste"]);
  assert.deepEqual(toggleCategory(["roads"], "roads"), []);
  const row = alertRowFromForm({ ...form, categories: ["waste", "nope"] });
  assert.deepEqual(row.categories, ["waste"]);
  assert.equal(row.radius_km, 5);
});

test("resolving needs a note and an after photo, and cannot be bulk applied", () => {
  assert.equal(validateStatusChange({ from: "in_progress", to: "resolved", note: "Fixed the road surface.", hasPhoto: false }).ok, false);
  assert.equal(validateStatusChange({ from: "in_progress", to: "resolved", note: "Fixed the road surface.", hasPhoto: true }).ok, true);
  assert.equal(validateStatusChange({ from: "in_progress", to: "resolved", note: "short", hasPhoto: true }).ok, false);
  assert.equal(canBulkChange(["x"], "resolved", "").ok, false);
});

test("outside-Bangladesh pins block the report form", () => {
  const values = { title: "Broken road near market", category: "roads", description: "A very long description of the problem here.", location: "Market road", latitude: "28.61", longitude: "77.21", notes: "" };
  const errors = validateReport(values, null, { location: locate(values.latitude, values.longitude) });
  assert.ok(errors.latitude);
});
