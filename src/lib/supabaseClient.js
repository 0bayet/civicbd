import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const looksConfigured = Boolean(url && key) && !url.includes("YOUR-PROJECT-REF") && !key.includes("xxxx");

export const isSupabaseConfigured = looksConfigured;

export const supabase = looksConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
      },
    })
  : null;
