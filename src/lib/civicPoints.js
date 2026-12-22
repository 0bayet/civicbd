import { supabase } from "./supabaseClient";

export async function fetchMyPoints() {
  const { data, error } = await supabase.rpc("my_civic_points");
  return { stats: error ? null : data, error };
}

export async function fetchLeaderboard(month) {
  const { data, error } = await supabase.rpc("monthly_leaderboard", { p_month: month ? `${month}-01` : null });
  return { board: error ? null : data, error };
}
