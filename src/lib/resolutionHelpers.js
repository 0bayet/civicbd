export const REOPEN_REASON_MIN = 10;
export const REOPEN_REASON_MAX = 450;
export const FEEDBACK_MAX = 500;
export const MAX_REOPENS = 3;

export const RATING_LABELS = {
  1: "Not fixed",
  2: "Poor",
  3: "Okay",
  4: "Good",
  5: "Excellent",
};

const LINK_PATTERN = /(https?:\/\/|www\.)/i;

export function validateRating(rating, comment = "") {
  const value = Number(rating);
  if (!Number.isInteger(value) || value < 1 || value > 5) return "Choose a rating from 1 to 5 stars.";
  const text = String(comment ?? "").trim();
  if (text.length > FEEDBACK_MAX) return `Keep your feedback under ${FEEDBACK_MAX} characters.`;
  if (LINK_PATTERN.test(text)) return "Links are not allowed in feedback.";
  return "";
}

export function validateReopenReason(reason) {
  const text = String(reason ?? "").trim();
  if (text.length < REOPEN_REASON_MIN) return `Tell us what is still wrong (at least ${REOPEN_REASON_MIN} characters).`;
  if (text.length > REOPEN_REASON_MAX) return `Keep the reason under ${REOPEN_REASON_MAX} characters.`;
  if (LINK_PATTERN.test(text)) return "Links are not allowed in the reason.";
  return "";
}

export function verificationLabel({ status, verification }) {
  if (status !== "resolved") return "";
  if (verification === "confirmed") return "Fix confirmed by the reporter";
  return "Waiting for the reporter to confirm the fix";
}

export function reopenedLabel(count) {
  const value = Number(count) || 0;
  if (value <= 0) return "";
  return value === 1 ? "Reopened once" : `Reopened ${value} times`;
}

export function canCompare(issue) {
  return Boolean(issue && issue.status === "resolved" && issue.photo && issue.afterPhoto);
}

export function formatAverage(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "–";
  return Number(value).toFixed(1);
}

export function ratingSummary(avg, count) {
  const total = Number(count) || 0;
  if (total === 0) return "No ratings yet";
  return `${formatAverage(avg)} out of 5 from ${total} ${total === 1 ? "rating" : "ratings"}`;
}

export function distributionBars(distribution = {}) {
  const counts = [5, 4, 3, 2, 1].map((stars) => ({ stars, count: Number(distribution[String(stars)] ?? distribution[stars] ?? 0) }));
  const max = Math.max(...counts.map((item) => item.count), 0);
  return counts.map((item) => ({ ...item, percent: max === 0 ? 0 : Math.round((item.count / max) * 100) }));
}

export function satisfactionRate(distribution = {}) {
  const get = (stars) => Number(distribution[String(stars)] ?? 0);
  const total = [1, 2, 3, 4, 5].reduce((sum, stars) => sum + get(stars), 0);
  if (total === 0) return null;
  return Math.round(((get(4) + get(5)) / total) * 1000) / 10;
}

export function friendlyResolutionError(error) {
  if (!error) return "";
  const message = String(error.message || "").toLowerCase();
  if (error.name === "AuthRetryableFetchError" || message.includes("failed to fetch") || message.includes("network")) {
    return "We could not reach the server. Check your internet connection and try again.";
  }
  if (message.includes("only the person who sent")) return "Only the person who sent this report can do that.";
  if (message.includes("only the reporter and people who supported")) return "Only the reporter and people who supported this report can rate the fix. Support the report first.";
  if (message.includes("only resolved reports")) return "Only resolved reports can be rated.";
  if (message.includes("only a resolved report")) return "This report is not marked resolved.";
  if (message.includes("already confirmed")) return "You already confirmed this fix.";
  if (message.includes("three times")) return "This report was already reopened three times. Please write to the site team.";
  if (message.includes("more than 30 days")) return "This report was resolved more than 30 days ago. Please send a new report.";
  if (message.includes("not marked resolved")) return "This report is not marked resolved.";
  if (message.includes("links are not allowed")) return "Links are not allowed in feedback.";
  if (message.includes("1 to 5")) return "Choose a rating from 1 to 5 stars.";
  if (message.includes("restricted")) return "Your account is restricted, so you cannot do this.";
  if (message.includes("report not found") || error.code === "P0002") return "This report no longer exists.";
  if (error.code === "42501") return "Please sign in again and retry.";
  return "That could not be saved. Please try again.";
}
