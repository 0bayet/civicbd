import { DIVISIONS } from "../data/divisions.js";

export const MESSAGE_MAX = 1000;
export const REASON_MIN = 5;
export const REASON_MAX = 300;
export const PAGE_SIZE = 15;
export const PIN_LIMIT = 3;
export const EDIT_WINDOW_MINUTES = 15;
export const COMMUNITY_CATEGORIES = [
  { id: "roads", label: "Roads & potholes" },
  { id: "waste", label: "Garbage & waste" },
  { id: "drainage", label: "Drainage & waterlogging" },
  { id: "streetlight", label: "Streetlights" },
  { id: "infrastructure", label: "Public infrastructure" },
  { id: "water", label: "Water supply" },
  { id: "other", label: "Other" },
];
export const SORTS = [
  { id: "new", label: "Latest" },
  { id: "top", label: "Top (upvotes)" },
];
export const ADMIN_FILTERS = [
  { id: "flagged", label: "Reported by people" },
  { id: "hidden", label: "Hidden" },
  { id: "pinned", label: "Pinned" },
  { id: "recent", label: "Recent" },
];

const LINK_PATTERN = /(https?:\/\/|www\.)/i;

export function divisionById(id) {
  return DIVISIONS.find((item) => item.id === id) ?? null;
}

export function categoryById(id) {
  return COMMUNITY_CATEGORIES.find((item) => item.id === id) ?? null;
}

export function divisionIdFromName(name) {
  const key = String(name ?? "").trim().toLowerCase();
  return DIVISIONS.find((item) => item.id === key || item.name.toLowerCase() === key)?.id ?? "";
}

export function cleanTags({ division, category }) {
  return { division: divisionById(division) ? division : "", category: categoryById(category) ? category : "" };
}

export function communityPath({ division, category } = {}) {
  const tags = cleanTags({ division, category });
  const params = new URLSearchParams();
  if (tags.division) params.set("division", tags.division);
  if (tags.category) params.set("category", tags.category);
  const query = params.toString();
  return query ? `/community?${query}` : "/community";
}

export function hasLink(text) {
  return LINK_PATTERN.test(String(text ?? ""));
}

export function validateMessage(text) {
  const value = String(text ?? "").trim();
  if (value.length < 1) return "Write a message first.";
  if (value.length > MESSAGE_MAX) return `A message must be ${MESSAGE_MAX} characters or fewer.`;
  if (hasLink(value)) return "Links are not allowed in the community.";
  return "";
}

export function validateReason(text, what = "this action") {
  const value = String(text ?? "").trim();
  if (value.length < REASON_MIN) return `Give a short reason for ${what} (at least ${REASON_MIN} characters).`;
  if (value.length > REASON_MAX) return `The reason must be ${REASON_MAX} characters or fewer.`;
  return "";
}

export function postPermission({ signedIn, blocked }) {
  if (!signedIn) return "login";
  if (blocked) return "blocked";
  return "allowed";
}

export function timeAgo(iso, now = Date.now()) {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function applyVote(message, value) {
  const previous = Number(message.my_vote) || 0;
  if (value === previous) return message;
  let likes = message.likes ?? 0;
  let dislikes = message.dislikes ?? 0;
  if (previous === 1) likes -= 1;
  if (previous === -1) dislikes -= 1;
  if (value === 1) likes += 1;
  if (value === -1) dislikes += 1;
  return { ...message, my_vote: value, likes: Math.max(0, likes), dislikes: Math.max(0, dislikes) };
}

export function applyUpvote(message, on) {
  if (on === Boolean(message.i_upvoted)) return message;
  return { ...message, i_upvoted: on, upvotes: Math.max(0, (message.upvotes ?? 0) + (on ? 1 : -1)) };
}

export function insertInsertedMessage(list, message, sort = "new") {
  const pinned = list.filter((item) => item.pinned);
  const rest = list.filter((item) => !item.pinned);
  const next = sort === "top" ? [...rest, message] : [message, ...rest];
  return [...pinned, ...next];
}

export function canEditMessage(message, now = Date.now()) {
  if (!message?.is_mine) return false;
  const created = new Date(message.created_at).getTime();
  if (Number.isNaN(created)) return false;
  return now - created < EDIT_WINDOW_MINUTES * 60 * 1000;
}

export function canShowPinButton(message, isAdmin) {
  return Boolean(isAdmin) && !message.parent_id;
}

export function friendlyCommunityError(error, stage = "post") {
  if (!error) return "";
  const message = String(error.message || "").toLowerCase();
  if (message.includes("too fast")) return "You are sending messages too fast. Please wait a little and try again.";
  if (message.includes("already sent")) return "You already sent this message.";
  if (message.includes("only reply to a main message")) return "You can only reply to a main message.";
  if (message.includes("not available")) return "This message is no longer available.";
  if (message.includes("edited for 15 minutes")) return "Messages can only be edited for 15 minutes after posting.";
  if (message.includes("cannot mute yourself")) return "You cannot mute yourself.";
  if (error.code === "invalid_image") return "Choose a JPG, PNG or WebP photo, or an MP4 or WebM video.";
  if (message.includes("mime") || message.includes("exceeded the maximum") || message.includes("payload too large")) return "The file could not be uploaded. Photos (JPG, PNG, WebP) must be under 5 MB and videos (MP4, WebM) under 25 MB.";
  if (message.includes("at most 3 pinned")) return "At most 3 messages can be pinned. Unpin one first.";
  if (message.includes("restore this message")) return "Restore this message before pinning it.";
  if (message.includes("only a main message")) return "Only a main message can be pinned.";
  if (message.includes("reason is required")) return "Give a short reason.";
  if (message.includes("administrator access")) return "Your account is not allowed to do this. Sign in as an administrator.";
  if (message.includes("community_messages_body_check") || message.includes("violates check constraint")) {
    return "Messages must be 1 to 1000 characters and cannot contain links.";
  }
  if (message.includes("duplicate key")) return "You already did this.";
  if (error.code === "42501" || message.includes("row-level security")) {
    return stage === "post"
      ? "You cannot post right now. Your account may be restricted, or the message was removed."
      : "You are not allowed to do this. Your account may be restricted.";
  }
  if (error.code === "P0002" || message.includes("not found")) return "This message no longer exists. Refresh the page.";
  if (error.name === "AuthRetryableFetchError" || message.includes("failed to fetch") || message.includes("network")) {
    return "We could not reach the server. Check your internet connection and try again.";
  }
  if (stage === "vote") return "Your vote could not be saved. Please try again.";
  if (stage === "flag") return "Your report could not be sent. Please try again.";
  if (stage === "edit") return "Your edit could not be saved. Please try again.";
  if (stage === "delete") return "The message could not be deleted. Please try again.";
  return "Your message could not be sent. Please try again.";
}

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 25 * 1024 * 1024;

export function detectMediaType(bytes) {
  if (!bytes || bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { kind: "image", mime: "image/jpeg", ext: "jpg" };
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((byte, index) => bytes[index] === byte)) return { kind: "image", mime: "image/png", ext: "png" };
  const at = (offset, list) => list.every((value, index) => bytes[offset + index] === value);
  if (at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50])) return { kind: "image", mime: "image/webp", ext: "webp" };
  if (at(4, [0x66, 0x74, 0x79, 0x70])) return { kind: "video", mime: "video/mp4", ext: "mp4" };
  if (at(0, [0x1a, 0x45, 0xdf, 0xa3])) return { kind: "video", mime: "video/webm", ext: "webm" };
  return null;
}

export function mediaKindFromPath(path) {
  if (!path) return "";
  return /\.(mp4|webm)$/i.test(path) ? "video" : "image";
}

export function validateMedia(file) {
  if (!file) return "";
  const isVideo = typeof file.type === "string" && file.type.startsWith("video/");
  const limit = isVideo ? VIDEO_MAX_BYTES : IMAGE_MAX_BYTES;
  if (file.size > limit) return isVideo ? "The video must be under 25 MB." : "The photo must be under 5 MB.";
  return "";
}

export const HERO_BADGES = {
  gold: "Gold Guardian",
  silver: "Silver Sentinel",
  bronze: "Bronze Builder",
  star: "Rising Star",
};

export function heroBadge(tier) {
  return HERO_BADGES[tier] ? { tier, label: HERO_BADGES[tier] } : null;
}
