import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import { fetchOwnProfile } from "@/lib/profiles";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [initializing, setInitializing] = useState(isSupabaseConfigured);
  const [profile, setProfile] = useState(null);
  const [profileStatus, setProfileStatus] = useState("idle");
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const manualSignOut = useRef(false);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      setInitializing(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession ?? null);
      if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
      if (event === "SIGNED_IN") setSessionEnded(false);
      if (event === "SIGNED_OUT") {
        setPasswordRecovery(false);
        if (!manualSignOut.current) setSessionEnded(true);
        manualSignOut.current = false;
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user?.id ?? null;
  const loadProfile = useCallback(async (id) => {
    setProfileStatus("loading");
    try {
      const { profile: row, error } = await fetchOwnProfile(id);
      if (error) {
        setProfile(null);
        setProfileStatus("error");
      } else if (!row) {
        setProfile(null);
        setProfileStatus("missing");
      } else {
        setProfile(row);
        setProfileStatus("ready");
      }
    } catch {
      setProfile(null);
      setProfileStatus("error");
    }
  }, []);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setProfileStatus("idle");
      return;
    }
    loadProfile(userId);
  }, [userId, loadProfile]);

  const signOut = useCallback(async () => {
    manualSignOut.current = true;
    if (supabase) await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setProfileStatus("idle");
    setPasswordRecovery(false);
  }, []);

  const value = useMemo(
    () => ({
      configured: isSupabaseConfigured,
      initializing,
      session,
      user: session?.user ?? null,
      profile,
      profileStatus,
      isAdmin: profile?.role === "admin",
      passwordRecovery,
      sessionEnded,
      dismissSessionEnded: () => setSessionEnded(false),
      refreshProfile: () => (userId ? loadProfile(userId) : Promise.resolve()),
      setProfile,
      signOut,
    }),
    [initializing, session, profile, profileStatus, passwordRecovery, sessionEnded, userId, loadProfile, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
