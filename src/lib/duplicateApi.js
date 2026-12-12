import { supabase } from "./supabaseClient";
import { invalidatePublicIssues } from "./publicIssues";

export async function recordDuplicateMatches(reportId, matches) {
  if (!matches || matches.length === 0) return { count: 0, error: null };
  const { data, error } = await supabase.rpc("record_duplicate_matches", { p_report: reportId, p_matches: matches });
  return { count: error ? 0 : data ?? 0, error };
}

export async function fetchDuplicateLinks(reportId) {
  const { data, error } = await supabase.rpc("report_duplicate_links", { p_report: reportId });
  return { links: error ? [] : data ?? [], error };
}

export async function disputeDuplicate(id, reason) {
  const { data, error } = await supabase.rpc("dispute_duplicate", { p_id: id, p_reason: reason?.trim() || null });
  if (!error) invalidatePublicIssues();
  return { result: error ? null : data, error };
}

export async function reviewDuplicate(id, decision, note) {
  const { data, error } = await supabase.rpc("admin_review_duplicate", { p_id: id, p_decision: decision, p_note: note?.trim() || null });
  if (!error) invalidatePublicIssues();
  return { result: error ? null : data, error };
}

export async function linkDuplicate(reportId, originalRef) {
  const { data, error } = await supabase.rpc("admin_link_duplicate", { p_report: reportId, p_original_ref: originalRef });
  if (!error) invalidatePublicIssues();
  return { result: error ? null : data, error };
}

export async function listOpenDuplicates(filter = "open") {
  const { data, error } = await supabase.rpc("admin_list_duplicates", { p_filter: filter, p_limit: 50 });
  return { items: error ? [] : data ?? [], error };
}
