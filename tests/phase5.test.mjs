import test from "node:test";
import assert from "node:assert/strict";
import {
  validateStatusChange, validatePrivateNote, nextStatusOptions, filterAdminReports, friendlyAdminError,
  statusTotals, describeActivity, barHeights,
} from "../src/lib/adminHelpers.js";

test("status change rules mirror the database", () => {
  assert.equal(validateStatusChange({ from: "pending", to: "verified" }).ok, true);
  assert.equal(validateStatusChange({ from: "pending", to: "pending" }).ok, false);
  assert.equal(validateStatusChange({ from: "pending", to: "bogus" }).ok, false);
  assert.equal(validateStatusChange({ from: "pending", to: "rejected", note: "" }).ok, false);
  assert.equal(validateStatusChange({ from: "pending", to: "rejected", note: "abc" }).ok, false);
  assert.equal(validateStatusChange({ from: "pending", to: "rejected", note: "Duplicate of CBD-00012" }).ok, true);
  assert.equal(validateStatusChange({ from: "verified", to: "resolved", hasPhoto: true }).ok, false);
  assert.equal(validateStatusChange({ from: "verified", to: "resolved", note: "Pothole filled in" }).ok, false);
  assert.equal(validateStatusChange({ from: "verified", to: "resolved", hasPhoto: true, note: "Too short" }).ok, false);
  assert.equal(validateStatusChange({ from: "verified", to: "resolved", hasPhoto: true, note: "Pothole filled in" }).ok, true);
  assert.equal(validateStatusChange({ from: "verified", to: "in_progress", hasPhoto: true }).ok, false);
  assert.equal(validateStatusChange({ from: "resolved", to: "resolved", hasPhoto: true, note: "Replaced the photo" }).ok, true);
  assert.equal(validateStatusChange({ from: "pending", to: "verified", note: "x".repeat(501) }).ok, false);
});

test("private notes need real text", () => {
  assert.ok(validatePrivateNote("  "));
  assert.ok(validatePrivateNote("a"));
  assert.equal(validatePrivateNote("Called the ward office"), "");
  assert.ok(validatePrivateNote("x".repeat(1001)));
});

test("next status suggestions", () => {
  assert.deepEqual(nextStatusOptions("pending"), ["verified", "rejected"]);
  assert.deepEqual(nextStatusOptions("resolved"), []);
  assert.deepEqual(nextStatusOptions("unknown"), []);
});

test("queue search matches title, place and reference", () => {
  const rows = [
    { title: "Deep pothole", location_text: "Road 5, Dhanmondi", ref_no: 42 },
    { title: "Broken light", location_text: "GEC Circle, Chattogram", ref_no: 7 },
  ];
  assert.equal(filterAdminReports(rows, { query: "" }).length, 2);
  assert.equal(filterAdminReports(rows, { query: "pothole" }).length, 1);
  assert.equal(filterAdminReports(rows, { query: "chattogram" })[0].ref_no, 7);
  assert.equal(filterAdminReports(rows, { query: "CBD-00042" })[0].ref_no, 42);
  assert.equal(filterAdminReports(rows, { query: "zzz" }).length, 0);
});

test("admin errors are friendly and never raw", () => {
  assert.match(friendlyAdminError({ code: "42501", message: "Administrator access required" }), /administrator/i);
  assert.match(friendlyAdminError({ message: "A reason is required to reject a report" }), /reason/i);
  assert.match(friendlyAdminError({ message: "Failed to fetch" }), /internet/i);
  assert.match(friendlyAdminError({ code: "invalid_image" }, "upload"), /real JPG/);
  assert.doesNotMatch(friendlyAdminError({ message: "select * from secret" }), /select/);
  assert.equal(friendlyAdminError(null), "");
});

test("totals, activity text and chart heights", () => {
  const totals = statusTotals({ pending: 2, verified: 1, in_progress: 1, resolved: 4, rejected: 2 });
  assert.equal(totals.total, 10);
  assert.equal(totals.open, 4);
  assert.equal(totals.resolvedRate, 40);
  assert.equal(statusTotals({}).resolvedRate, 0);
  assert.equal(describeActivity({ ref_no: 3, old_status: null, new_status: "pending" }), "CBD-00003 was reported");
  assert.equal(describeActivity({ ref_no: 3, old_status: "pending", new_status: "verified" }), "CBD-00003 was verified");
  assert.deepEqual(barHeights([0, 0]), [0, 0]);
  assert.deepEqual(barHeights([0, 5, 10]), [0, 50, 100]);
  assert.equal(barHeights([1, 1000])[0], 6);
});

import {
  validateReason, validateReportEdit, reportEditChanged, canBulkChange, csvCell, toCsv,
  userActions, userStatusLabel, auditLabel, friendlyManageError,
} from "../src/lib/adminHelpers.js";

test("reasons need real text", () => {
  assert.ok(validateReason("abc"));
  assert.ok(validateReason("x".repeat(301)));
  assert.equal(validateReason("Spam reports"), "");
});

test("report edit mirrors the database limits", () => {
  const good = { title: "A proper title", description: "A description that is long enough", location: "Road 5, Dhaka", category: "roads" };
  assert.deepEqual(validateReportEdit(good), {});
  assert.ok(validateReportEdit({ ...good, title: "Short" }).title);
  assert.ok(validateReportEdit({ ...good, description: "too short" }).description);
  assert.ok(validateReportEdit({ ...good, location: "abc" }).location);
  assert.ok(validateReportEdit({ ...good, category: "" }).category);
  const report = { title: "A proper title", description: "A description that is long enough", location_text: "Road 5, Dhaka", category: "roads" };
  assert.equal(reportEditChanged(report, good), false);
  assert.equal(reportEditChanged(report, { ...good, title: "Another title" }), true);
});

test("bulk changes are limited and a rejection needs a reason", () => {
  assert.equal(canBulkChange([], "verified").ok, false);
  assert.equal(canBulkChange(Array.from({ length: 51 }, (_, i) => String(i)), "verified").ok, false);
  assert.equal(canBulkChange(["a"], "bogus").ok, false);
  assert.equal(canBulkChange(["a"], "rejected", "").ok, false);
  assert.equal(canBulkChange(["a"], "rejected", "Duplicate reports").ok, true);
  assert.equal(canBulkChange(["a", "b"], "verified").ok, true);
});

test("CSV export is safe against spreadsheet formulas", () => {
  assert.equal(csvCell("=HYPERLINK(\"x\")"), "\"'=HYPERLINK(\"\"x\"\")\"");
  assert.equal(csvCell("+1"), "'+1");
  assert.equal(csvCell("-5"), "'-5");
  assert.equal(csvCell("@sum"), "'@sum");
  assert.equal(csvCell("a,b"), "\"a,b\"");
  assert.equal(csvCell(null), "");
  const csv = toCsv([{ a: "x", b: "y,z" }], [{ header: "A", value: (r) => r.a }, { header: "B", value: (r) => r.b }]);
  assert.ok(csv.includes("A,B\r\nx,\"y,z\"\r\n"));
});

test("which user actions are offered", () => {
  const user = { id: "u1", role: "user", is_blocked: false };
  assert.deepEqual(userActions(user, "me"), { canBlock: true, canUnblock: false, canPromote: true, canDemote: false });
  assert.deepEqual(userActions({ ...user, is_blocked: true }, "me"), { canBlock: false, canUnblock: true, canPromote: false, canDemote: false });
  assert.deepEqual(userActions({ ...user, role: "admin" }, "me"), { canBlock: false, canUnblock: false, canPromote: false, canDemote: true });
  assert.deepEqual(userActions({ ...user, id: "me" }, "me"), { canBlock: false, canUnblock: false, canPromote: false, canDemote: false });
  assert.equal(userStatusLabel({ role: "user", is_blocked: true }), "Blocked");
  assert.equal(userStatusLabel({ role: "admin", is_blocked: false }), "Administrator");
});

test("audit labels and friendly manage errors", () => {
  assert.equal(auditLabel("delete_report"), "Report deleted");
  assert.equal(auditLabel("something_new"), "Admin action");
  assert.match(friendlyManageError({ message: "You cannot block yourself" }), /yourself/i);
  assert.match(friendlyManageError({ code: "42501", message: "x" }), /administrator/i);
  assert.match(friendlyManageError({ message: "Failed to fetch" }), /internet/i);
  assert.doesNotMatch(friendlyManageError({ message: "duplicate key value violates unique constraint foo" }), /duplicate key/);
});
