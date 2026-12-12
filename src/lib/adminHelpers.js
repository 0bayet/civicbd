import { formatRef } from "./reportHelpers.js";

export const ADMIN_STATUSES = ["pending", "verified", "in_progress", "resolved", "rejected"];
export const NOTE_LIMIT = 500;
export const PRIVATE_NOTE_LIMIT = 1000;
export const REJECT_REASON_MIN = 5;
export const RESOLVE_NOTE_MIN = 10;

export function validateStatusChange({ from, to, note = "", hasPhoto = false }) {
  const text = String(note).trim();
  if (!ADMIN_STATUSES.includes(to)) return { ok: false, error: "Choose a status." };
  if (to === from && !hasPhoto) return { ok: false, error: "The report already has this status." };
  if (hasPhoto && to !== "resolved") return { ok: false, error: "A resolution photo can only be added when marking a report resolved." };
  if (text.length > NOTE_LIMIT) return { ok: false, error: `The note must be ${NOTE_LIMIT} characters or fewer.` };
  if (to === "resolved") {
    if (!hasPhoto) return { ok: false, error: "Add an after photo before marking this report resolved." };
    if (text.length < RESOLVE_NOTE_MIN) return { ok: false, error: `Describe what was done (at least ${RESOLVE_NOTE_MIN} characters).` };
  }
  if (to === "rejected" && text.length < REJECT_REASON_MIN) return { ok: false, error: "Give a short reason for rejecting this report." };
  return { ok: true, error: "" };
}

export function validatePrivateNote(note) {
  const text = String(note ?? "").trim();
  if (text.length < 2) return "Write a note first.";
  if (text.length > PRIVATE_NOTE_LIMIT) return `The note must be ${PRIVATE_NOTE_LIMIT} characters or fewer.`;
  return "";
}

export function nextStatusOptions(current) {
  const path = { pending: ["verified", "rejected"], verified: ["in_progress", "resolved", "rejected"], in_progress: ["resolved"], resolved: [], rejected: ["pending"] };
  return path[current] ?? [];
}

export function filterAdminReports(reports, { query = "" } = {}) {
  const q = String(query).trim().toLowerCase();
  if (!q) return reports;
  return reports.filter((report) =>
    [report.title, report.location_text, formatRef(report.ref_no), String(report.ref_no)].join(" ").toLowerCase().includes(q)
  );
}

export function friendlyAdminError(error, stage = "save") {
  if (!error) return "";
  const message = String(error.message || "").toLowerCase();
  if (error.code === "invalid_image") return "That file is not a real JPG, PNG or WebP image. Choose another photo.";
  if (error.code === "42501" || message.includes("administrator access")) return "Your account is not allowed to do this. Sign in as an administrator.";
  if (message.includes("reason is required")) return "Give a short reason for rejecting this report.";
  if (message.includes("after photo is required")) return "Add an after photo before marking this report resolved.";
  if (message.includes("resolution description is required")) return "Describe what was done (at least 10 characters).";
  if (message.includes("already confirmed")) return "The reporter already confirmed this resolution, so its photo can no longer be replaced.";
  if (message.includes("already has this status")) return "The report already has this status. Refresh the page to see the latest.";
  if (message.includes("report not found") || error.code === "P0002") return "This report no longer exists.";
  if (error.name === "AuthRetryableFetchError" || message.includes("failed to fetch") || message.includes("network")) {
    return "We could not reach the server. Check your internet connection and try again.";
  }
  if (stage === "upload") {
    if (message.includes("too large") || message.includes("exceeded") || error.statusCode === "413") return "The photo is larger than 5 MB. Choose a smaller photo.";
    return "The photo could not be uploaded. Try again, or save without a photo.";
  }
  if (error.code === "22023" || error.code === "23514") return "Some details are not valid. Check the form and try again.";
  return stage === "note" ? "The note could not be saved. Please try again." : "The change could not be saved. Please try again.";
}

export function statusTotals(byStatus = {}) {
  const totals = Object.fromEntries(ADMIN_STATUSES.map((status) => [status, Number(byStatus[status] ?? 0)]));
  totals.total = ADMIN_STATUSES.reduce((sum, status) => sum + totals[status], 0);
  totals.open = totals.pending + totals.verified + totals.in_progress;
  totals.resolvedRate = totals.total ? Math.round((totals.resolved / totals.total) * 100) : 0;
  return totals;
}

export function describeActivity(entry) {
  const ref = formatRef(entry.ref_no);
  if (!entry.old_status) return `${ref} was reported`;
  if (entry.old_status === "resolved" && entry.by_admin === false) return `${ref} was reopened by the reporter`;
  const verbs = { verified: "verified", in_progress: "marked in progress", resolved: "marked resolved", rejected: "rejected", pending: "moved back to pending" };
  return `${ref} was ${verbs[entry.new_status] ?? `changed to ${entry.new_status}`}`;
}

export function barHeights(values) {
  const max = Math.max(...values, 0);
  return values.map((value) => (max === 0 ? 0 : Math.max(value > 0 ? 6 : 0, Math.round((value / max) * 100))));
}

export const REASON_MIN = 5;
export const REASON_LIMIT = 300;
export const BULK_LIMIT = 50;
export const USER_FILTERS = [
  { id: "all", label: "All users" },
  { id: "active", label: "Active" },
  { id: "blocked", label: "Blocked" },
  { id: "admins", label: "Administrators" },
];

export function validateReason(text, what = "this action") {
  const value = String(text ?? "").trim();
  if (value.length < REASON_MIN) return `Give a short reason for ${what} (at least ${REASON_MIN} characters).`;
  if (value.length > REASON_LIMIT) return `The reason must be ${REASON_LIMIT} characters or fewer.`;
  return "";
}

export function validateReportEdit(values) {
  const errors = {};
  const title = String(values.title ?? "").trim();
  const description = String(values.description ?? "").trim();
  const location = String(values.location ?? "").trim();
  if (title.length < 8 || title.length > 90) errors.title = "The title must be 8 to 90 characters.";
  if (description.length < 20 || description.length > 1000) errors.description = "The description must be 20 to 1000 characters.";
  if (location.length < 5 || location.length > 120) errors.location = "The location must be 5 to 120 characters.";
  if (!values.category) errors.category = "Choose a category.";
  return errors;
}

export function reportEditChanged(report, values) {
  return (
    String(values.title ?? "").trim() !== report.title ||
    String(values.description ?? "").trim() !== report.description ||
    String(values.location ?? "").trim() !== report.location_text ||
    values.category !== report.category
  );
}

export function canBulkChange(ids, status, note = "") {
  if (!ids || ids.length === 0) return { ok: false, error: "Select at least one report." };
  if (ids.length > BULK_LIMIT) return { ok: false, error: `Select at most ${BULK_LIMIT} reports at a time.` };
  if (!ADMIN_STATUSES.includes(status)) return { ok: false, error: "Choose a status." };
  if (status === "resolved") return { ok: false, error: "Open each report to mark it resolved: it needs an after photo and a description." };
  if (status === "rejected" && String(note).trim().length < REJECT_REASON_MIN) {
    return { ok: false, error: "Give a short reason for rejecting these reports." };
  }
  if (String(note).trim().length > NOTE_LIMIT) return { ok: false, error: `The note must be ${NOTE_LIMIT} characters or fewer.` };
  return { ok: true, error: "" };
}

export function csvCell(value) {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows, columns) {
  const header = columns.map((column) => csvCell(column.header)).join(",");
  const lines = rows.map((row) => columns.map((column) => csvCell(column.value(row))).join(","));
  return `﻿${[header, ...lines].join("\r\n")}\r\n`;
}

export function userStatusLabel(user) {
  if (user.is_blocked) return "Blocked";
  return user.role === "admin" ? "Administrator" : "Active";
}

export function userActions(user, currentUserId) {
  if (!user || user.id === currentUserId) return { canBlock: false, canUnblock: false, canPromote: false, canDemote: false };
  return {
    canBlock: !user.is_blocked && user.role !== "admin",
    canUnblock: Boolean(user.is_blocked),
    canPromote: user.role !== "admin" && !user.is_blocked,
    canDemote: user.role === "admin",
  };
}

export const AUDIT_LABELS = {
  status_change: "Status changed",
  block_user: "User blocked",
  unblock_user: "User unblocked",
  change_role: "Role changed",
  delete_report: "Report deleted",
  edit_report: "Report edited",
  remove_photo: "Photo removed",
  hide_comment: "Comment hidden",
  restore_comment: "Comment restored",
  delete_comment: "Comment deleted",
  confirm_duplicate: "Duplicate linked",
  dismiss_duplicate: "Duplicate dismissed",
  pin_message: "Message pinned",
  unpin_message: "Message unpinned",
  hide_message: "Message hidden",
  restore_message: "Message restored",
  delete_message: "Message deleted",
};

export function auditLabel(action) {
  return AUDIT_LABELS[action] ?? "Admin action";
}

export function friendlyManageError(error) {
  if (!error) return "";
  const message = String(error.message || "").toLowerCase();
  if (error.code === "42501" || message.includes("administrator access")) return "Your account is not allowed to do this. Sign in as an administrator.";
  if (message.includes("cannot block yourself")) return "You cannot block yourself.";
  if (message.includes("cannot change your own role")) return "You cannot change your own role.";
  if (message.includes("remove the administrator role")) return "Remove the administrator role before blocking this user.";
  if (message.includes("unblock this user")) return "Unblock this user before making them an administrator.";
  if (message.includes("already has this role")) return "The user already has this role. Refresh the list.";
  if (message.includes("reason is required")) return "Give a short reason.";
  if (message.includes("user not found") || message.includes("report not found") || error.code === "P0002") return "That item no longer exists. Refresh the page.";
  if (message.includes("nothing was changed")) return "Nothing was changed.";
  if (message.includes("no such photo")) return "This report has no such photo.";
  if (message.includes("at most 50")) return "Select at most 50 reports at a time.";
  if (message.includes("open each report")) return "Open each report to mark it resolved: it needs an after photo and a description.";
  if (message.includes("duplicate of itself")) return "A report cannot be a duplicate of itself, or of one of its own duplicates.";
  if (message.includes("no report has that number")) return "No report has that number.";
  if (message.includes("original report is rejected")) return "The original report is rejected, so it cannot be linked to.";
  if (error.name === "AuthRetryableFetchError" || message.includes("failed to fetch") || message.includes("network")) {
    return "We could not reach the server. Check your internet connection and try again.";
  }
  if (error.code === "22023" || error.code === "23514") return "Some details are not valid. Check the form and try again.";
  return "The action could not be completed. Please try again.";
}
