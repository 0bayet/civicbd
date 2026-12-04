import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { fetchUnreadCount } from "@/lib/notifications";
import { POLL_INTERVAL_MS } from "@/lib/notificationHelpers";

const NotificationsContext = createContext({ unread: 0, refresh: () => {}, setUnread: () => {} });

export function NotificationsProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [unread, setUnread] = useState(0);
  const active = useRef(true);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured || !userId) {
      setUnread(0);
      return;
    }
    try {
      const { count, error } = await fetchUnreadCount();
      if (active.current && !error) setUnread(count);
    } catch {
      return;
    }
  }, [userId]);

  useEffect(() => {
    active.current = true;
    refresh();
    if (!userId) return () => {
      active.current = false;
    };
    const timer = window.setInterval(refresh, POLL_INTERVAL_MS);
    const onFocus = () => refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active.current = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId, refresh]);

  const value = useMemo(() => ({ unread, refresh, setUnread }), [unread, refresh]);
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  return useContext(NotificationsContext);
}
