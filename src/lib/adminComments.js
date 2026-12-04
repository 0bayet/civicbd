import { supabase } from "./supabaseClient";

const PAGE_SIZE = 25;

export { PAGE_SIZE as COMMENT_PAGE_SIZE };

export async function fetchAdminComments({ filter = "flagged", offset = 0 } = {}) {
  const { data, error } = await supabase.rpc("admin_list_comments", {
    p_filter: filter,
    p_limit: PAGE_SIZE,
    p_offset: offset,
  });
  if (error) return { comments: [], total: 0, summary: null, error };
  return { comments: data.rows ?? [], total: data.total ?? 0, summary: data.summary ?? null, error: null };
}

export async function moderateComment({ commentId, action, reason }) {
  const { error } = await supabase.rpc("admin_moderate_comment", {
    p_comment_id: commentId,
    p_action: action,
    p_reason: reason?.trim() || null,
  });
  return { error };
}
