import test from "node:test";
import assert from "node:assert/strict";
import {
  validateMessage, validateReason, hasLink, postPermission, timeAgo, applyVote, applyUpvote, communityPath, cleanTags, divisionIdFromName, categoryById,
  insertInsertedMessage, canShowPinButton, friendlyCommunityError, divisionById, MESSAGE_MAX,
} from "../src/lib/communityHelpers.js";
import { auditLabel } from "../src/lib/adminHelpers.js";

test("eight divisions are available", () => {
  assert.equal(divisionById("dhaka").name, "Dhaka");
  assert.equal(divisionById("mymensingh").name, "Mymensingh");
  assert.equal(divisionById("atlantis"), null);
});

test("messages: length, links and emoji", () => {
  assert.ok(validateMessage(""));
  assert.ok(validateMessage("   "));
  assert.ok(validateMessage("x".repeat(MESSAGE_MAX + 1)));
  assert.ok(validateMessage("see www.example.com"));
  assert.ok(validateMessage("https://example.com"));
  assert.equal(validateMessage("Road is fixed 💚🔥"), "");
  assert.equal(validateMessage("আমাদের এলাকার রাস্তা ঠিক হয়েছে"), "");
  assert.equal(hasLink("no link here"), false);
});

test("reasons need real text", () => {
  assert.ok(validateReason("abc"));
  assert.ok(validateReason("x".repeat(301)));
  assert.equal(validateReason("Spam in this room"), "");
});

test("who can post", () => {
  assert.equal(postPermission({ signedIn: false, blocked: false }), "login");
  assert.equal(postPermission({ signedIn: true, blocked: true }), "blocked");
  assert.equal(postPermission({ signedIn: true, blocked: false }), "allowed");
});

test("time ago", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  assert.equal(timeAgo("2026-12-10T11:59:50Z", now), "just now");
  assert.equal(timeAgo("2026-12-10T11:30:00Z", now), "30 min ago");
  assert.equal(timeAgo("2026-12-10T09:00:00Z", now), "3 h ago");
  assert.equal(timeAgo("2026-12-07T12:00:00Z", now), "3 d ago");
  assert.equal(timeAgo("not a date", now), "");
});

test("votes switch between like and dislike locally", () => {
  const base = { likes: 2, dislikes: 1, my_vote: 0 };
  const liked = applyVote(base, 1);
  assert.deepEqual(liked, { likes: 3, dislikes: 1, my_vote: 1 });
  const switched = applyVote(liked, -1);
  assert.deepEqual(switched, { likes: 2, dislikes: 2, my_vote: -1 });
  assert.deepEqual(applyVote(switched, 0), { likes: 2, dislikes: 1, my_vote: 0 });
  assert.equal(applyVote(base, 0), base);
  assert.equal(applyVote({ likes: 0, dislikes: 0, my_vote: 1 }, 0).likes, 0);
});

test("a new message goes below the pinned ones", () => {
  const list = [{ id: "p", pinned: true }, { id: "a", pinned: false }];
  assert.deepEqual(insertInsertedMessage(list, { id: "n", pinned: false }).map((m) => m.id), ["p", "n", "a"]);
  assert.deepEqual(insertInsertedMessage(list, { id: "n", pinned: false }, "top").map((m) => m.id), ["p", "a", "n"]);
});

test("only admins can pin main messages", () => {
  assert.equal(canShowPinButton({ parent_id: null }, true), true);
  assert.equal(canShowPinButton({ parent_id: "x" }, true), false);
  assert.equal(canShowPinButton({ parent_id: null }, false), false);
});

test("friendly errors never show database text", () => {
  assert.match(friendlyCommunityError({ message: "You are sending messages too fast. Please wait" }), /too fast/);
  assert.match(friendlyCommunityError({ message: "At most 3 pinned messages are allowed" }), /3 messages/);
  assert.match(friendlyCommunityError({ code: "42501", message: "new row violates row-level security policy" }), /cannot post/);
  assert.match(friendlyCommunityError({ message: "Failed to fetch" }), /internet/);
  assert.doesNotMatch(friendlyCommunityError({ message: "relation community_messages does not exist" }), /relation/);
});

test("new audit labels", () => {
  assert.equal(auditLabel("pin_message"), "Message pinned");
  assert.equal(auditLabel("delete_message"), "Message deleted");
});

test("upvotes update locally", () => {
  const message = { upvotes: 4, i_upvoted: false };
  assert.deepEqual(applyUpvote(message, true), { upvotes: 5, i_upvoted: true });
  assert.equal(applyUpvote(message, false), message);
  assert.equal(applyUpvote({ upvotes: 0, i_upvoted: true }, false).upvotes, 0);
});

test("tags are cleaned and turned into a community link", () => {
  assert.deepEqual(cleanTags({ division: "dhaka", category: "roads" }), { division: "dhaka", category: "roads" });
  assert.deepEqual(cleanTags({ division: "mars", category: "aliens" }), { division: "", category: "" });
  assert.equal(communityPath({ division: "sylhet", category: "water" }), "/community?division=sylhet&category=water");
  assert.equal(communityPath({ division: "x" }), "/community");
  assert.equal(communityPath(), "/community");
  assert.equal(divisionIdFromName("Dhaka"), "dhaka");
  assert.equal(divisionIdFromName(null), "");
  assert.equal(categoryById("roads").label, "Roads & potholes");
  assert.equal(categoryById("zzz"), null);
});
