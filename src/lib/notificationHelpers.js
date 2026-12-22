import { formatRef } from "./reportHelpers.js";

const STATUS_WORDS = {
  pending: "pending",
  verified: "verified",
  in_progress: "in progress",
  resolved: "resolved",
  rejected: "rejected",
};

const CATEGORY_WORDS = {
  roads: "road",
  waste: "waste",
  drainage: "drainage",
  streetlight: "street light",
  infrastructure: "infrastructure",
  water: "water",
  other: "",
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
      body: item.body
        ? `Message from the team: ${item.body}${meta.status === "resolved" ? " Please check the fix and confirm it or ask to reopen." : ""}`
        : "",
    };
  }
  if (item?.kind === "nearby" && meta.ref_no) {
    const category = CATEGORY_WORDS[meta.category] ?? "";
    const meters = Number(meta.distance_m);
    const away = Number.isFinite(meters) ? (meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${(meters / 1000).toFixed(1)} km`) : "";
    return {
      title: `New ${category ? `${category} ` : ""}issue${away ? ` ${away} from your alert spot` : " near you"}`,
      body: item.body ? `${formatRef(meta.ref_no)}: ${item.body}` : formatRef(meta.ref_no),
    };
  }
  if (item?.kind === "resolution" && meta.ref_no) {
    return { title: `A report you supported was resolved: ${formatRef(meta.ref_no)}`, body: "Look at the before and after photos and tell us if it is really fixed." };
  }
  if (item?.kind === "reopen" && meta.ref_no) {
    return { title: `${formatRef(meta.ref_no)} was reopened by the reporter`, body: item.body ? `Reason: ${item.body}` : "" };
  }
  if (item?.kind === "duplicate" && meta.ref_no) {
    return {
      title: `Your report ${formatRef(meta.ref_no)} was linked to an existing report`,
      body: meta.original_ref_no ? `It matches ${formatRef(meta.original_ref_no)}. Your support was added there.` : item.body || "",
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
  if ((item?.kind === "nearby" || item?.kind === "resolution") && item.report_id) return `/issues/${item.report_id}`;
  if (item?.kind === "duplicate" && item.report_id) return `/my-reports/${item.report_id}`;
  if (item?.kind === "reopen" && item.report_id) return `/admin/reports/${item.report_id}`;
  if (item?.kind === "community") return "/community";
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
