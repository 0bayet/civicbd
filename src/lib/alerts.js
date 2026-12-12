import { supabase } from "./supabaseClient";
import { alertRowFromForm } from "./alertHelpers";

const COLUMNS = "enabled, radius_km, categories, latitude, longitude, place_label, updated_at";

export async function fetchAlertPreferences() {
  const { data, error } = await supabase.from("alert_preferences").select(COLUMNS).maybeSingle();
  return { prefs: error ? null : data, error };
}

export async function saveAlertPreferences(form, userId) {
  const row = alertRowFromForm(form);
  const { data, error } = await supabase
    .from("alert_preferences")
    .upsert({ user_id: userId, ...row }, { onConflict: "user_id" })
    .select(COLUMNS)
    .single();
  return { prefs: error ? null : data, error };
}

export async function setAlertsEnabled(enabled) {
  const { error } = await supabase.from("alert_preferences").update({ enabled }).not("user_id", "is", null);
  return { error };
}

export async function deleteAlertPreferences() {
  const { error } = await supabase.from("alert_preferences").delete().not("user_id", "is", null);
  return { error };
}
