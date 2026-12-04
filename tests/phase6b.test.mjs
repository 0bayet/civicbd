import test from "node:test";
import assert from "node:assert/strict";
import {
  NOTIFICATION_PAGE_SIZE,
  badgeLabel,
  unreadLabel,
  describeNotification,
  notificationLink,
  countUnread,
  friendlyNotificationError,
  timeAgo,
} from "../src/lib/notificationHelpers.js";

test("badge never shows zero and caps at 9+", () => {
  assert.equal(badgeLabel(0), "");
  assert.equal(badgeLabel(-3), "");
  assert.equal(badgeLabel(undefined), "");
  assert.equal(badgeLabel(1), "1");
  assert.equal(badgeLabel(9), "9");
  assert.equal(badgeLabel(10), "9+");
  assert.equal(badgeLabel(250), "9+");
});

test("screen reader label includes the unread count", () => {
  assert.equal(unreadLabel(0), "Notifications");
  assert.equal(unreadLabel(3), "Notifications, 3 unread");
});

test("status notifications read well and include the admin message", () => {
  const item = { kind: "status", body: "Confirmed with the ward office", meta: { ref_no: 42, status: "in_progress" } };
  const text = describeNotification(item);
  assert.equal(text.title, "Your report CBD-00042 is now in progress");
  assert.match(text.body, /Confirmed with the ward office/);
  assert.equal(describeNotification({ kind: "status", meta: { ref_no: 7, status: "resolved" } }).body, "");
  assert.equal(describeNotification({ kind: "status", meta: { ref_no: 7, status: "weird" } }).title, "Your report CBD-00007 is now updated");
});

test("comment, account and unknown notifications", () => {
  assert.equal(describeNotification({ kind: "comment", meta: { ref_no: 5 } }).title, "New comment on your report CBD-00005");
  assert.equal(describeNotification({ kind: "account", body: "Spam", meta: { blocked: true } }).title, "Your account was restricted");
  assert.match(describeNotification({ kind: "account", body: "Spam", meta: { blocked: true } }).body, /Spam/);
  assert.equal(describeNotification({ kind: "account", meta: { blocked: false } }).title, "Your account was restored");
  assert.equal(describeNotification({ kind: "other", title: "Hello", body: "World", meta: {} }).title, "Hello");
  assert.equal(describeNotification(null).title, "Update");
});

test("each notification opens the right page", () => {
  assert.equal(notificationLink({ kind: "status", report_id: "abc" }), "/my-reports/abc");
  assert.equal(notificationLink({ kind: "comment", report_id: "abc" }), "/issues/abc");
  assert.equal(notificationLink({ kind: "account" }), "/dashboard");
  assert.equal(notificationLink({ kind: "status" }), "/dashboard");
  assert.equal(notificationLink(null), "/dashboard");
});

test("unread counting", () => {
  assert.equal(countUnread([]), 0);
  assert.equal(countUnread(null), 0);
  assert.equal(countUnread([{ read_at: null }, { read_at: "2026-12-01T00:00:00Z" }, {}]), 2);
  assert.equal(NOTIFICATION_PAGE_SIZE, 20);
});

test("errors are friendly and never raw", () => {
  assert.match(friendlyNotificationError({ message: "Failed to fetch" }), /internet/i);
  assert.match(friendlyNotificationError({ code: "42501" }), /sign in/i);
  assert.match(friendlyNotificationError({ message: "x" }, "read"), /mark the notification/);
  assert.match(friendlyNotificationError({ message: "x" }, "delete"), /remove/);
  assert.match(friendlyNotificationError({ message: "select * from secrets" }), /could not load/);
  assert.doesNotMatch(friendlyNotificationError({ message: "select * from secrets" }), /select/);
  assert.equal(friendlyNotificationError(null), "");
});

test("relative time", () => {
  const now = new Date("2026-12-04T12:00:00Z").getTime();
  assert.equal(timeAgo("2026-12-04T11:59:40Z", now), "just now");
  assert.equal(timeAgo("2026-12-04T11:30:00Z", now), "30 min ago");
  assert.equal(timeAgo("2026-12-04T11:00:00Z", now), "1 hour ago");
  assert.equal(timeAgo("2026-12-04T07:00:00Z", now), "5 hours ago");
  assert.equal(timeAgo("2026-12-03T10:00:00Z", now), "1 day ago");
  assert.equal(timeAgo("2026-11-29T12:00:00Z", now), "5 days ago");
  assert.match(timeAgo("2026-09-01T12:00:00Z", now), /2026/);
  assert.equal(timeAgo("not a date", now), "");
  assert.equal(timeAgo("2026-12-04T12:05:00Z", now), "just now");
});
