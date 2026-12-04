import { supabase } from "./supabaseClient";
import { isUuid } from "./reportHelpers";

const COLUMNS = "id, report_id, body, created_at, author_name, is_team, is_mine";
const MAX_COMMENTS = 200;

export async function fetchComments(reportId) {
  if (!isUuid(reportId)) return { comments: [], error: null };
  const { data, error } = await supabase
    .from("public_comments")
    .select(COLUMNS)
    .eq("report_id", reportId)
    .order("created_at", { ascending: true })
    .limit(MAX_COMMENTS);
  if (error) return { comments: [], error };
  return { comments: data ?? [], error: null };
}

export async function addComment(reportId, body) {
  const { error } = await supabase.from("report_comments").insert({ report_id: reportId, body: body.trim() });
  return { error };
}

export async function deleteOwnComment(commentId) {
  const { error } = await supabase.from("report_comments").delete().eq("id", commentId);
  return { error };
}

export async function flagComment(commentId) {
  const { data, error } = await supabase.rpc("flag_comment", { p_comment_id: commentId, p_reason: null });
  return { result: data ?? null, error };
}
