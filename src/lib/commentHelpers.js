export const COMMENT_MIN = 2;
export const COMMENT_MAX = 500;
export const FLAG_THRESHOLD = 3;
export const COMMENT_FILTERS = [
  { id: "flagged", label: "Reported by people" },
  { id: "hidden", label: "Hidden" },
  { id: "all", label: "All comments" },
];
export const MODERATION_REASON_MAX = 200;

const LINK_PATTERN = /(https?:\/\/|www\.)/i;

export function hasLink(text) {
  return LINK_PATTERN.test(String(text ?? ""));
}

export function validateComment(text) {
  const value = String(text ?? "").trim();
  if (value.length < COMMENT_MIN) return `Write at least ${COMMENT_MIN} characters.`;
  if (value.length > COMMENT_MAX) return `A comment must be ${COMMENT_MAX} characters or fewer.`;
  if (hasLink(value)) return "Links are not allowed in comments.";
  return "";
}

export function commentPermission({ signedIn, blocked }) {
  if (!signedIn) return "login";
  if (blocked) return "blocked";
  return "allowed";
}

export function friendlyCommentError(error, stage = "post") {
  if (!error) return "";
  const message = String(error.message || "").toLowerCase();
  if (message.includes("report_comments_no_links")) return "Links are not allowed in comments.";
  if (message.includes("report_comments_length")) return `A comment must be between ${COMMENT_MIN} and ${COMMENT_MAX} characters.`;
  if (message.includes("comment limit")) return "You have posted many comments in the last hour. Please try again later.";
  if (message.includes("restricted")) return "Your account is restricted, so you cannot do this.";
  if (message.includes("your own comment")) return "You cannot report your own comment.";
  if (message.includes("comment not found") || error.code === "P0002") return "This comment no longer exists.";
  if (error.code === "42501" || message.includes("row-level security")) {
    return stage === "post" ? "You cannot comment right now. Your account may be restricted, or the report is no longer public." : "You are not allowed to do this.";
  }
  if (error.name === "AuthRetryableFetchError" || message.includes("failed to fetch") || message.includes("network")) {
    return "We could not reach the server. Check your internet connection and try again.";
  }
  if (stage === "flag") return "Your report could not be sent. Please try again.";
  if (stage === "delete") return "The comment could not be deleted. Please try again.";
  return "Your comment could not be saved. Please try again.";
}

export function friendlyModerationError(error) {
  if (!error) return "";
  const message = String(error.message || "").toLowerCase();
  if (error.code === "42501" || message.includes("administrator access")) return "Your account is not allowed to do this. Sign in as an administrator.";
  if (message.includes("already hidden")) return "The comment is already hidden. Refresh the list.";
  if (message.includes("already visible")) return "The comment is already visible. Refresh the list.";
  if (message.includes("comment not found") || error.code === "P0002") return "That comment no longer exists. Refresh the list.";
  if (error.name === "AuthRetryableFetchError" || message.includes("failed to fetch") || message.includes("network")) {
    return "We could not reach the server. Check your internet connection and try again.";
  }
  return "The action could not be completed. Please try again.";
}

export function moderationActions(comment) {
  if (!comment) return [];
  return comment.status === "hidden" ? ["restore", "delete"] : ["hide", "delete"];
}

export function commentCountLabel(count) {
  return count === 1 ? "1 comment" : `${count} comments`;
}

export function flagLabel(count) {
  if (!count) return "No reports";
  return count === 1 ? "1 report" : `${count} reports`;
}
