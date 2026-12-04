import test from "node:test";
import assert from "node:assert/strict";
import { isUuid, formatRef, detectImageType, buildReportRow, friendlyReportError, countByStatus } from "../src/lib/reportHelpers.js";
import { safeReturnPath } from "../src/lib/redirects.js";
import { validateReport } from "../src/lib/validators.js";

const base = { title: "Deep pothole near school", category: "roads", description: "A deep pothole that is dangerous for children.", location: "Road 5, Dhanmondi", latitude: "", longitude: "", notes: "" };

test("reference format", () => {
  assert.equal(formatRef(42), "CBD-00042");
  assert.equal(formatRef(123456), "CBD-123456");
});

test("uuid check blocks bad ids before any query", () => {
  assert.ok(isUuid("123e4567-e89b-12d3-a456-426614174000"));
  assert.ok(!isUuid("CIR-2035"));
  assert.ok(!isUuid("1; drop table reports"));
  assert.ok(!isUuid(undefined));
});

test("image type is detected from content, not from the name", () => {
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
  const exe = new Uint8Array([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0, 4, 0, 0, 0]);
  assert.equal(detectImageType(jpg).ext, "jpg");
  assert.equal(detectImageType(png).ext, "png");
  assert.equal(detectImageType(webp).ext, "webp");
  assert.equal(detectImageType(exe), null);
  assert.equal(detectImageType(new Uint8Array([1, 2])), null);
});

test("report row contains only allowed columns and never status or user_id", () => {
  const row = buildReportRow({ ...base, latitude: "23.75", longitude: "90.37", notes: "  note  " }, "a/b.jpg");
  assert.deepEqual(Object.keys(row).sort(), ["category", "description", "image_path", "latitude", "location_text", "longitude", "notes", "title"]);
  assert.equal(row.latitude, 23.75);
  assert.equal(row.notes, "note");
  const bare = buildReportRow(base, null);
  assert.equal(bare.latitude, null);
  assert.equal(bare.notes, null);
  assert.equal(bare.image_path, null);
});

test("friendly errors never leak raw database text", () => {
  assert.match(friendlyReportError({ message: "Daily report limit reached" }), /20 reports/);
  assert.match(friendlyReportError({ message: "Failed to fetch" }), /internet/);
  assert.match(friendlyReportError({ code: "invalid_image" }, "upload"), /real JPG/);
  assert.match(friendlyReportError({ message: "The object exceeded the maximum allowed size" }, "upload"), /5 MB/);
  const raw = friendlyReportError({ message: "new row violates row-level security policy for table reports_secret" });
  assert.doesNotMatch(raw, /reports_secret/);
});

test("dashboard counts", () => {
  const counts = countByStatus([{ status: "pending" }, { status: "pending" }, { status: "resolved" }, { status: "rejected" }]);
  assert.deepEqual(counts, { total: 4, pending: 2, verified: 0, in_progress: 0, resolved: 1, rejected: 1 });
});

test("new protected pages are valid return paths", () => {
  assert.equal(safeReturnPath("/report", "user"), "/report");
  assert.equal(safeReturnPath("/my-reports/abc", "user"), "/my-reports/abc");
  assert.equal(safeReturnPath("/reports-evil", "user"), null);
});

test("report form validation still works", () => {
  assert.deepEqual(validateReport(base, null), {});
  assert.ok(validateReport({ ...base, title: "x" }, null).title);
  assert.ok(validateReport({ ...base, latitude: "51.5", longitude: "-0.1" }, null).latitude);
});
