import test from "node:test";
import assert from "node:assert/strict";
import {
  COMMENT_MAX,
  hasLink,
  validateComment,
  commentPermission,
  friendlyCommentError,
  friendlyModerationError,
  moderationActions,
  commentCountLabel,
  flagLabel,
} from "../src/lib/commentHelpers.js";
import { auditLabel } from "../src/lib/adminHelpers.js";

test("comment rules mirror the database", () => {
  assert.ok(validateComment(""));
  assert.ok(validateComment("a"));
  assert.ok(validateComment("   a   "));
  assert.equal(validateComment("Same pothole here, please fix"), "");
  assert.equal(validateComment("ok"), "");
  assert.ok(validateComment("x".repeat(COMMENT_MAX + 1)));
  assert.equal(validateComment("x".repeat(COMMENT_MAX)), "");
});

test("links are refused in every common form", () => {
  assert.equal(hasLink("see https://example.com"), true);
  assert.equal(hasLink("see HTTP://example.com"), true);
  assert.equal(hasLink("visit www.example.com"), true);
  assert.equal(hasLink("The road near the www bridge"), false);
  assert.equal(hasLink("Deep pothole near the market"), false);
  assert.match(validateComment("buy now www.spam.example"), /links/i);
});

test("who may comment", () => {
  assert.equal(commentPermission({ signedIn: false, blocked: false }), "login");
  assert.equal(commentPermission({ signedIn: false, blocked: true }), "login");
  assert.equal(commentPermission({ signedIn: true, blocked: true }), "blocked");
  assert.equal(commentPermission({ signedIn: true, blocked: false }), "allowed");
});

test("comment errors are friendly and never raw", () => {
  assert.match(friendlyCommentError({ message: 'violates check constraint "report_comments_no_links"' }), /links/i);
  assert.match(friendlyCommentError({ message: 'violates check constraint "report_comments_length"' }), /between 2 and 500/);
  assert.match(friendlyCommentError({ message: "Comment limit reached", code: "P0001" }), /many comments/i);
  assert.match(friendlyCommentError({ message: "Your account is restricted", code: "42501" }, "flag"), /restricted/i);
  assert.match(friendlyCommentError({ code: "42501", message: "new row violates row-level security policy" }, "post"), /cannot comment/i);
  assert.match(friendlyCommentError({ message: "You cannot report your own comment" }, "flag"), /own comment/i);
  assert.match(friendlyCommentError({ message: "Failed to fetch" }), /internet/i);
  assert.match(friendlyCommentError({ message: "select * from secrets" }, "flag"), /could not be sent/);
  assert.doesNotMatch(friendlyCommentError({ message: "select * from secrets" }), /select/);
  assert.equal(friendlyCommentError(null), "");
});

test("moderation errors and actions", () => {
  assert.match(friendlyModerationError({ code: "42501", message: "Administrator access required" }), /administrator/i);
  assert.match(friendlyModerationError({ message: "The comment is already hidden" }), /already hidden/);
  assert.match(friendlyModerationError({ message: "The comment is already visible" }), /already visible/);
  assert.match(friendlyModerationError({ message: "Comment not found", code: "P0002" }), /no longer exists/);
  assert.doesNotMatch(friendlyModerationError({ message: "drop table x" }), /drop/);
  assert.deepEqual(moderationActions({ status: "visible" }), ["hide", "delete"]);
  assert.deepEqual(moderationActions({ status: "hidden" }), ["restore", "delete"]);
  assert.deepEqual(moderationActions(null), []);
});

test("labels", () => {
  assert.equal(commentCountLabel(0), "0 comments");
  assert.equal(commentCountLabel(1), "1 comment");
  assert.equal(commentCountLabel(5), "5 comments");
  assert.equal(flagLabel(0), "No reports");
  assert.equal(flagLabel(1), "1 report");
  assert.equal(flagLabel(3), "3 reports");
  assert.equal(auditLabel("hide_comment"), "Comment hidden");
  assert.equal(auditLabel("restore_comment"), "Comment restored");
  assert.equal(auditLabel("delete_comment"), "Comment deleted");
});
