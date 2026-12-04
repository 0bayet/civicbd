import { supabase } from "./supabaseClient";
import { NOTIFICATION_PAGE_SIZE } from "./notificationHelpers";

const COLUMNS = "id, report_id, kind, title, body, meta, read_at, created_at";

export async function fetchNotifications({ offset = 0 } = {}) {
  const { data, error } = await supabase
    .from("notifications")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .range(offset, offset + NOTIFICATION_PAGE_SIZE - 1);
  if (error) return { items: [], error };
  return { items: data ?? [], error: null };
}

export async function fetchUnreadCount() {
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  if (error) return { count: 0, error };
  return { count: count ?? 0, error: null };
}

export async function markNotificationRead(id) {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .is("read_at", null);
  return { error };
}

export async function markAllNotificationsRead() {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);
  return { error };
}

export async function removeNotification(id) {
  const { error } = await supabase.from("notifications").delete().eq("id", id);
  return { error };
}

export async function removeReadNotifications() {
  const { error } = await supabase.from("notifications").delete().not("read_at", "is", null);
  return { error };
}
