import { supabase } from "./supabaseClient";
import { isUuid } from "./reportHelpers";

const PAGE_SIZE = 25;
const AUDIT_PAGE = 50;

export { PAGE_SIZE as USER_PAGE_SIZE, AUDIT_PAGE as AUDIT_PAGE_SIZE };

export async function fetchUsers({ query = "", filter = "all", offset = 0 } = {}) {
  const { data, error } = await supabase.rpc("admin_list_users", {
    p_query: query.trim() || null,
    p_filter: filter,
    p_limit: PAGE_SIZE,
    p_offset: offset,
  });
  if (error) return { users: [], total: 0, summary: null, error };
  return { users: data.rows ?? [], total: data.total ?? 0, summary: data.summary ?? null, error: null };
}

export async function fetchUserName(userId) {
  if (!isUuid(userId)) return "";
  const { data } = await supabase.from("profiles").select("full_name, email").eq("id", userId).maybeSingle();
  return data ? data.full_name || data.email || "" : "";
}

export async function setUserBlocked({ userId, blocked, reason }) {
  const { error } = await supabase.rpc("admin_set_user_blocked", {
    p_user: userId,
    p_blocked: blocked,
    p_reason: blocked ? reason.trim() : null,
  });
  return { error };
}

export async function setUserRole({ userId, role }) {
  const { error } = await supabase.rpc("admin_set_user_role", { p_user: userId, p_role: role });
  return { error };
}

export async function fetchAuditLog({ offset = 0 } = {}) {
  const { data, error } = await supabase
    .from("admin_audit_log")
    .select("id, admin_id, action, target_type, target_id, summary, created_at")
    .order("created_at", { ascending: false })
    .range(offset, offset + AUDIT_PAGE - 1);
  if (error) return { entries: [], error };
  const ids = [...new Set(data.map((row) => row.admin_id).filter(Boolean))];
  let names = {};
  if (ids.length > 0) {
    const { data: profiles } = await supabase.from("profiles").select("id, full_name, email").in("id", ids);
    names = Object.fromEntries((profiles ?? []).map((row) => [row.id, row.full_name || row.email || "Administrator"]));
  }
  return { entries: data.map((row) => ({ ...row, admin: row.admin_id ? names[row.admin_id] ?? "Administrator" : "Removed account" })), error: null };
}
