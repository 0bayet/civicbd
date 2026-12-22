import { supabase } from "./supabaseClient";
import { detectImageType, isUuid } from "./reportHelpers";
import { invalidatePublicIssues } from "./publicIssues";

const BUCKET = "report-images";
const QUEUE_COLUMNS = "id, ref_no, user_id, title, category, status, location_text, created_at, updated_at";
const FULL_COLUMNS =
  "id, ref_no, user_id, title, description, category, location_text, latitude, longitude, notes, image_path, after_image_path, status, created_at, updated_at, district, division, resolution_note, resolved_at, verification, reopen_count, duplicate_of";
const MAX_ROWS = 500;

async function namesFor(userIds) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (ids.length === 0) return {};
  const { data } = await supabase.from("profiles").select("id, full_name").in("id", ids);
  return Object.fromEntries((data ?? []).map((row) => [row.id, row.full_name || "CivicBD member"]));
}

export async function fetchAdminReports({ status = "all", category = "all", userId = "" } = {}) {
  let request = supabase.from("reports").select(QUEUE_COLUMNS).order("created_at", { ascending: false }).limit(MAX_ROWS);
  if (status !== "all") request = request.eq("status", status);
  if (category !== "all") request = request.eq("category", category);
  if (userId && isUuid(userId)) request = request.eq("user_id", userId);
  const { data, error } = await request;
  if (error) return { reports: [], error };
  const names = await namesFor(data.map((row) => row.user_id));
  return { reports: data.map((row) => ({ ...row, reporter: names[row.user_id] ?? "CivicBD member" })), error: null };
}

export async function fetchStatusCounts() {
  const statuses = ["pending", "verified", "in_progress", "resolved", "rejected"];
  const results = await Promise.all(
    statuses.map((status) => supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", status))
  );
  const failed = results.find((result) => result.error);
  if (failed) return { counts: null, error: failed.error };
  return { counts: Object.fromEntries(statuses.map((status, index) => [status, results[index].count ?? 0])), error: null };
}

export async function fetchAdminReport(id) {
  if (!isUuid(id)) return { report: null, error: null };
  const { data: report, error } = await supabase.from("reports").select(FULL_COLUMNS).eq("id", id).maybeSingle();
  if (error || !report) return { report: null, error };

  const [history, notes] = await Promise.all([
    supabase.from("report_status_history").select("id, old_status, new_status, note, changed_by, created_at").eq("report_id", id).order("created_at", { ascending: true }),
    supabase.from("admin_notes").select("id, note, author_id, created_at").eq("report_id", id).order("created_at", { ascending: false }),
  ]);
  const names = await namesFor([report.user_id, ...(notes.data ?? []).map((row) => row.author_id), ...(history.data ?? []).map((row) => row.changed_by)]);
  const firstError = history.error || notes.error;

  return {
    report: { ...report, reporter: names[report.user_id] ?? "CivicBD member" },
    history: (history.data ?? []).map((row) => ({ ...row, by: row.changed_by ? names[row.changed_by] ?? "CivicBD member" : "" })),
    notes: (notes.data ?? []).map((row) => ({ ...row, author: names[row.author_id] ?? "Administrator" })),
    error: firstError ?? null,
  };
}

export async function getAdminPhotoUrl(path) {
  if (!path) return "";
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  return error || !data ? "" : data.signedUrl;
}

export async function changeReportStatus({ reportId, status, note, photo, adminId }) {
  let afterPath = null;
  if (photo) {
    const bytes = new Uint8Array(await photo.slice(0, 12).arrayBuffer());
    const kind = detectImageType(bytes);
    if (!kind) return { result: null, error: { code: "invalid_image" }, stage: "upload" };
    afterPath = `${adminId}/${crypto.randomUUID()}.${kind.ext}`;
    const { error: uploadError } = await supabase.storage.from(BUCKET).upload(afterPath, photo, { contentType: kind.mime, upsert: false, cacheControl: "3600" });
    if (uploadError) return { result: null, error: uploadError, stage: "upload" };
  }

  const { data, error } = await supabase.rpc("admin_set_report_status", {
    p_report_id: reportId,
    p_status: status,
    p_note: note?.trim() || null,
    p_after_image_path: afterPath,
  });
  if (error) {
    if (afterPath) await supabase.storage.from(BUCKET).remove([afterPath]);
    return { result: null, error, stage: "save" };
  }
  invalidatePublicIssues();
  return { result: data, error: null, stage: "done" };
}

export async function addAdminNote(reportId, note) {
  const { error } = await supabase.from("admin_notes").insert({ report_id: reportId, note: note.trim() });
  return { error };
}

export async function fetchInsights(days = 30) {
  const { data, error } = await supabase.rpc("admin_insights", { p_days: days });
  return { insights: error ? null : data, error };
}

export async function deleteReport({ reportId, reason }) {
  const { data, error } = await supabase.rpc("admin_delete_report", { p_report_id: reportId, p_reason: reason.trim() });
  if (error) return { error };
  const paths = [data?.image_path, data?.after_image_path].filter(Boolean);
  let filesLeft = false;
  if (paths.length > 0) {
    const { error: removeError } = await supabase.storage.from(BUCKET).remove(paths);
    filesLeft = Boolean(removeError);
  }
  invalidatePublicIssues();
  return { error: null, filesLeft };
}

export async function updateReport({ reportId, title, description, category, location }) {
  const { error } = await supabase.rpc("admin_update_report", {
    p_report_id: reportId,
    p_title: title.trim(),
    p_description: description.trim(),
    p_category: category,
    p_location_text: location.trim(),
  });
  if (!error) invalidatePublicIssues();
  return { error };
}

export async function removeReportPhoto({ reportId, which }) {
  const { data, error } = await supabase.rpc("admin_remove_photo", { p_report_id: reportId, p_which: which });
  if (error) return { error };
  let fileLeft = false;
  if (data) {
    const { error: removeError } = await supabase.storage.from(BUCKET).remove([data]);
    fileLeft = Boolean(removeError);
  }
  invalidatePublicIssues();
  return { error: null, fileLeft };
}

export async function bulkSetStatus({ ids, status, note }) {
  const { data, error } = await supabase.rpc("admin_bulk_set_status", {
    p_ids: ids,
    p_status: status,
    p_note: note?.trim() || null,
  });
  if (!error) invalidatePublicIssues();
  return { result: error ? null : data, error };
}

export async function fetchHotspots(days = 7, min = 3) {
  const { data, error } = await supabase.rpc("admin_hotspots", { p_days: days, p_min: min });
  return { hotspots: error ? null : data, error };
}
