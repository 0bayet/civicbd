import { formatRef } from "./reportHelpers.js";

const STATUS_WORDS = {
  pending: "pending",
  verified: "verified",
  in_progress: "in progress",
  resolved: "resolved",
  rejected: "rejected",
};

export const NOTIFICATION_PAGE_SIZE = 20;
export const POLL_INTERVAL_MS = 60000;

export function badgeLabel(count) {
  const value = Number(count) || 0;
  if (value <= 0) return "";
  return value > 9 ? "9+" : String(value);
}

export function unreadLabel(count) {
  const value = Number(count) || 0;
  if (value <= 0) return "Notifications";
  return `Notifications, ${value} unread`;
}

export function describeNotification(item) {
  const meta = item?.meta ?? {};
  if (item?.kind === "status" && meta.ref_no && meta.status) {
    return {
      title: `Your report ${formatRef(meta.ref_no)} is now ${STATUS_WORDS[meta.status] ?? "updated"}`,
      body: item.body ? `Message from the team: ${item.body}` : "",
    };
  }
  if (item?.kind === "comment" && meta.ref_no) {
    return { title: `New comment on your report ${formatRef(meta.ref_no)}`, body: "" };
  }
  if (item?.kind === "account") {
    return {
      title: meta.blocked ? "Your account was restricted" : "Your account was restored",
      body: item.body ? `Reason: ${item.body}` : "",
    };
  }
  return { title: item?.title || "Update", body: item?.body || "" };
}

export function notificationLink(item) {
  if (item?.kind === "status" && item.report_id) return `/my-reports/${item.report_id}`;
  if (item?.kind === "comment" && item.report_id) return `/issues/${item.report_id}`;
  return "/dashboard";
}

export function countUnread(items) {
  return (items ?? []).filter((item) => !item.read_at).length;
}

export function friendlyNotificationError(error, stage = "load") {
  if (!error) return "";
  const message = String(error.message || "").toLowerCase();
  if (error.name === "AuthRetryableFetchError" || message.includes("failed to fetch") || message.includes("network")) {
    return "We could not reach the server. Check your internet connection and try again.";
  }
  if (error.code === "42501" || message.includes("row-level security")) return "You are not allowed to do this. Please sign in again.";
  if (stage === "read") return "We could not mark the notification as read. Please try again.";
  if (stage === "delete") return "We could not remove the notification. Please try again.";
  return "We could not load your notifications. Please try again.";
}

export function timeAgo(iso, now = Date.now()) {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return days === 1 ? "1 day ago" : `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
