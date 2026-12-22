import { supabase } from "./supabaseClient";
import { isUuid } from "./reportHelpers";
import { parseRefNo } from "./trackReport";
import { PAGE_SIZE, detectMediaType } from "./communityHelpers";

const BUCKET = "community-images";
const FEED_COLUMNS =
  "id, division, category, parent_id, body, pinned, created_at, edited_at, image_path, report_id, report_ref, report_title, report_category, report_status, author_name, is_official, is_mine, upvotes, i_upvoted, likes, dislikes, my_vote, reply_count";

async function withBadges(rows) {
  if (!rows || rows.length === 0) return rows;
  try {
    const { data, error } = await supabase.rpc("community_author_badges", { p_ids: rows.map((row) => row.id) });
    if (error || !Array.isArray(data)) return rows;
    const tiers = Object.fromEntries(data.map((row) => [row.message_id, row.tier]));
    return rows.map((row) => (tiers[row.id] ? { ...row, hero_tier: tiers[row.id] } : row));
  } catch {
    return rows;
  }
}

export async function fetchMessages({ division = "", category = "", sort = "new", offset = 0 }) {
  let request = supabase
    .from("community_feed")
    .select(FEED_COLUMNS)
    .is("parent_id", null)
    .eq("is_muted_author", false)
    .order("pinned", { ascending: false });
  if (division) request = request.eq("division", division);
  if (category) request = request.eq("category", category);
  if (sort === "top") request = request.order("upvotes", { ascending: false });
  request = request.order("created_at", { ascending: false }).range(offset, offset + PAGE_SIZE - 1);
  const { data, error } = await request;
  return { messages: error ? [] : await withBadges(data), error };
}

export async function fetchReplies(parentId) {
  if (!isUuid(parentId)) return { replies: [], error: null };
  const { data, error } = await supabase
    .from("community_feed")
    .select(FEED_COLUMNS)
    .eq("parent_id", parentId)
    .eq("is_muted_author", false)
    .order("created_at", { ascending: true })
    .limit(100);
  return { replies: error ? [] : await withBadges(data), error };
}

export function communityImageUrl(path) {
  if (!path) return "";
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function postMessage({ division = "", category = "", body, parentId = null, image = null, reportId = "", userId = "" }) {
  const row = { body: body.trim() };
  let imagePath = null;
  if (parentId) row.parent_id = parentId;
  else {
    if (division) row.division = division;
    if (category) row.category = category;
    if (reportId) row.report_id = reportId;
    if (image) {
      const bytes = new Uint8Array(await image.slice(0, 12).arrayBuffer());
      const kind = detectMediaType(bytes);
      if (!kind) return { message: null, error: { code: "invalid_image" } };
      imagePath = `${userId}/${crypto.randomUUID()}.${kind.ext}`;
      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(imagePath, image, { contentType: kind.mime, upsert: false, cacheControl: "3600" });
      if (uploadError) return { message: null, error: uploadError };
      row.image_path = imagePath;
    }
  }
  const { data, error } = await supabase.from("community_messages").insert(row).select("id").single();
  if (error) {
    if (imagePath) await supabase.storage.from(BUCKET).remove([imagePath]);
    return { message: null, error };
  }
  const { data: fresh, error: readError } = await supabase.from("community_feed").select(FEED_COLUMNS).eq("id", data.id).maybeSingle();
  return { message: readError ? null : fresh, error: null };
}

export async function editMessage(id, body) {
  const { data, error } = await supabase.from("community_messages").update({ body: body.trim() }).eq("id", id).select("id");
  if (error) return { error };
  if (!data || data.length === 0) return { error: { code: "P0002", message: "not found" } };
  const { data: fresh } = await supabase.from("community_feed").select("body, edited_at").eq("id", id).maybeSingle();
  return { error: null, fresh };
}

export async function lookupPublicReport(raw) {
  const refNo = parseRefNo(raw);
  if (!refNo) return { report: null, error: null };
  const { data, error } = await supabase
    .from("public_reports")
    .select("id, ref_no, title, category, status")
    .eq("ref_no", refNo)
    .maybeSingle();
  return { report: error ? null : data, error };
}

export async function muteAuthor(messageId) {
  const { error } = await supabase.rpc("community_mute_author", { p_message: messageId });
  return { error };
}

export async function unmuteAll() {
  const { data, error } = await supabase.rpc("community_unmute_all");
  return { count: error ? 0 : data, error };
}

export async function fetchMutedCount() {
  const { count, error } = await supabase.from("community_mutes").select("muted_user_id", { count: "exact", head: true });
  return { count: error ? 0 : count ?? 0, error };
}

export async function deleteOwnMessage(id, imagePath = "") {
  const { error } = await supabase.from("community_messages").delete().eq("id", id);
  if (!error && imagePath) await supabase.storage.from(BUCKET).remove([imagePath]);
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
