import { supabase } from "./supabaseClient";
import { invalidatePublicIssues } from "./publicIssues";

export async function getResolutionContext(reportId) {
  const { data, error } = await supabase.rpc("resolution_context", { p_report: reportId });
  return { context: error ? null : data, error };
}

export async function confirmResolution(reportId) {
  const { data, error } = await supabase.rpc("confirm_resolution", { p_report: reportId });
  if (!error) invalidatePublicIssues();
  return { result: error ? null : data, error };
}

export async function reopenReport(reportId, reason) {
  const { data, error } = await supabase.rpc("reopen_report", { p_report: reportId, p_reason: reason.trim() });
  if (!error) invalidatePublicIssues();
  return { result: error ? null : data, error };
}

export async function rateResolution(reportId, rating, comment) {
  const { data, error } = await supabase.rpc("rate_resolution", {
    p_report: reportId,
    p_rating: rating,
    p_comment: comment?.trim() || null,
  });
  if (!error) invalidatePublicIssues();
  return { result: error ? null : data, error };
}
