import { useCallback, useEffect, useState } from "react";
import { getCachedIssues, isStale, loadPublicIssues, subscribeIssues, usingDatabase } from "@/lib/publicIssues";

export default function usePublicIssues() {
  const [state, setState] = useState(() => {
    const saved = getCachedIssues();
    return { issues: saved ?? [], loading: saved === null, error: false };
  });

  const load = useCallback(async (force = false) => {
    try {
      const issues = await loadPublicIssues({ force });
      setState({ issues, loading: false, error: false });
    } catch {
      setState((current) => ({ ...current, loading: false, error: true }));
    }
  }, []);

  useEffect(() => {
    if (isStale() || getCachedIssues() === null) load();
    return subscribeIssues(() => {
      const saved = getCachedIssues();
      if (saved) setState((current) => (current.issues === saved ? current : { issues: saved, loading: false, error: false }));
    });
  }, [load]);

  return { ...state, source: usingDatabase ? "database" : "sample", reload: () => load(true) };
}
