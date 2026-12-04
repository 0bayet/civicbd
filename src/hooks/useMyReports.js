import { useCallback, useEffect, useState } from "react";
import { fetchMyReports } from "@/lib/reports";

export default function useMyReports() {
  const [state, setState] = useState({ reports: [], loading: true, error: false });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: false }));
    try {
      const { reports, error } = await fetchMyReports();
      setState({ reports, loading: false, error: Boolean(error) });
    } catch {
      setState({ reports: [], loading: false, error: true });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}
