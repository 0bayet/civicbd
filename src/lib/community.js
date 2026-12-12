import { supabase } from "./supabaseClient";
import { isUuid } from "./reportHelpers";
import { PAGE_SIZE } from "./communityHelpers";

const FEED_COLUMNS =
  "id, division, category, parent_id, body, pinned, created_at, author_name, is_official, is_mine, upvotes, i_upvoted, likes, dislikes, my_vote, reply_count";

export async function fetchMessages({ division = "", category = "", sort = "new", offset = 0 }) {
  let request = supabase
    .from("community_feed")
    .select(FEED_COLUMNS)
    .is("parent_id", null)
    .order("pinned", { ascending: false });
  if (division) request = request.eq("division", division);
  if (category) request = request.eq("category", category);
  if (sort === "top") request = request.order("upvotes", { ascending: false });
  request = request.order("created_at", { ascending: false }).range(offset, offset + PAGE_SIZE - 1);
  const { data, error } = await request;
  return { messages: error ? [] : data, error };
}

export async function fetchReplies(parentId) {
  if (!isUuid(parentId)) return { replies: [], error: null };
  const { data, error } = await supabase
    .from("community_feed")
    .select(FEED_COLUMNS)
    .eq("parent_id", parentId)
    .order("created_at", { ascending: true })
    .limit(100);
  return { replies: error ? [] : data, error };
}

export async function postMessage({ division = "", category = "", body, parentId = null }) {
  const row = { body: body.trim() };
  if (parentId) row.parent_id = parentId;
  else {
    if (division) row.division = division;
    if (category) row.category = category;
  }
  const { data, error } = await supabase.from("community_messages").insert(row).select("id").single();
  if (error) return { message: null, error };
  const { data: fresh, error: readError } = await supabase.from("community_feed").select(FEED_COLUMNS).eq("id", data.id).maybeSingle();
  return { message: readError ? null : fresh, error: null };
}

export async function deleteOwnMessage(id) {
  const { error } = await supabase.from("community_messages").delete().eq("id", id);
  return { error };
}

export async function setUpvote(id, on) {
  if (on) {
    const { error } = await supabase.from("community_upvotes").insert({ message_id: id });
    return { error };
  }
  const { error } = await supabase.from("community_upvotes").delete().eq("message_id", id);
  return { error };
}

export async function setVote(id, value, previous) {
  if (value === 0) {
    const { error } = await supabase.from("community_votes").delete().eq("message_id", id);
    return { error };
  }
  if (previous !== 0) {
    const { error } = await supabase.from("community_votes").update({ value }).eq("message_id", id);
    return { error };
  }
  const { error } = await supabase.from("community_votes").insert({ message_id: id, value });
  return { error };
}

export async function flagMessage(id) {
  const { error } = await supabase.from("community_message_flags").insert({ message_id: id });
  return { error };
}

export async function adminPinMessage(id, pinned) {
  const { error } = await supabase.rpc("admin_pin_message", { p_message: id, p_pinned: pinned });
  return { error };
}

export async function adminSetMessageHidden(id, hidden, reason = null) {
  const { error } = await supabase.rpc("admin_set_message_hidden", { p_message: id, p_hidden: hidden, p_reason: reason ? reason.trim() : null });
  return { error };
}

export async function adminDeleteMessage(id, reason) {
  const { error } = await supabase.rpc("admin_delete_message", { p_message: id, p_reason: reason.trim() });
  return { error };
}

export async function fetchAdminCommunityQueue(filter) {
  const { data, error } = await supabase.rpc("admin_community_queue", { p_filter: filter, p_limit: 50 });
  return { items: error ? [] : data ?? [], error };
}
