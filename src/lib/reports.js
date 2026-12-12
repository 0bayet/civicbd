import { supabase } from "./supabaseClient";
import { buildReportRow, detectImageType, isUuid } from "./reportHelpers";
import { invalidatePublicIssues } from "./publicIssues";

const BUCKET = "report-images";
const LIST_COLUMNS = "id, ref_no, title, category, status, location_text, created_at";
const FULL_COLUMNS =
  "id, ref_no, title, description, category, location_text, latitude, longitude, notes, image_path, after_image_path, status, created_at, updated_at, district, division, resolution_note, resolved_at, verification, reopen_count, duplicate_of";

export async function createReport(values, file, userId, district = null) {
  let imagePath = null;

  if (file) {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const kind = detectImageType(bytes);
    if (!kind) return { report: null, error: { code: "invalid_image" }, stage: "upload" };

    imagePath = `${userId}/${crypto.randomUUID()}.${kind.ext}`;
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(imagePath, file, { contentType: kind.mime, upsert: false, cacheControl: "3600" });
    if (uploadError) return { report: null, error: uploadError, stage: "upload" };
  }

  const { data, error } = await supabase
    .from("reports")
    .insert(buildReportRow(values, imagePath, district))
    .select(FULL_COLUMNS)
    .single();

  if (error) {
    if (imagePath) await supabase.storage.from(BUCKET).remove([imagePath]);
    return { report: null, error, stage: "save" };
  }
  invalidatePublicIssues();
  return { report: data, error: null, stage: "done" };
}

export async function fetchMyReports() {
  const { data, error } = await supabase
    .from("reports")
    .select(LIST_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(200);
  return { reports: data ?? [], error };
}

export async function fetchMyReport(id) {
  if (!isUuid(id)) return { report: null, history: [], error: null };
  const { data: report, error } = await supabase.from("reports").select(FULL_COLUMNS).eq("id", id).maybeSingle();
  if (error || !report) return { report: null, history: [], error };

  const { data: history, error: historyError } = await supabase
    .from("report_status_history")
    .select("id, old_status, new_status, note, created_at")
    .eq("report_id", id)
    .order("created_at", { ascending: true });
  return { report, history: history ?? [], error: historyError };
}

export async function getPhotoUrl(imagePath) {
  if (!imagePath) return "";
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(imagePath, 3600);
  return error || !data ? "" : data.signedUrl;
}
