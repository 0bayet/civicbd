import { supabase } from "./supabaseClient";

export async function fetchOwnProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_blocked, blocked_reason, created_at, updated_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) return { profile: null, error };
  return { profile: data, error: null };
}

export async function updateOwnFullName(userId, fullName) {
  const { data, error } = await supabase
    .from("profiles")
    .update({ full_name: fullName.trim() })
    .eq("id", userId)
    .select("id, full_name, role, is_blocked, blocked_reason, created_at, updated_at")
    .maybeSingle();
  return { profile: data, error };
}
