import { useEffect, useState } from "react";
import { Award } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { fetchMyPoints } from "@/lib/civicPoints";
import { levelFor } from "@/lib/civicHelpers";

export default function ImpactCard() {
  const [state, setState] = useState({ loading: true, error: false, stats: null });

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setState({ loading: false, error: false, stats: null });
      return undefined;
    }
    let alive = true;
    fetchMyPoints()
      .then(({ stats, error }) => alive && setState({ loading: false, error: Boolean(error), stats }))
      .catch(() => alive && setState({ loading: false, error: true, stats: null }));
    return () => {
      alive = false;
    };
  }, []);

  if (!isSupabaseConfigured) return null;
  const { loading, error, stats } = state;
  const level = levelFor(stats?.points);

  return (
    <section className="card card--padded impact-card" aria-labelledby="impact-title">
      <h2 className="aside-title" id="impact-title">
        <Award size={20} aria-hidden="true" /> My impact
      </h2>
      {loading ? (
        <p className="aside-text" role="status">Loading your points…</p>
      ) : error || !stats ? (
        <p className="aside-text">Your points could not be loaded. Make sure the Phase 12 SQL was run.</p>
      ) : (
        <>
          <p className="impact-card__top">
            <span className="impact-card__points">{stats.points}</span>
            <span className="impact-card__level">points · Level {level.id + 1}: {level.name}</span>
          </p>
          <div className="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={level.progress} aria-label="Progress to the next level">
            <span className="bar__fill" style={{ width: `${level.progress}%` }} />
          </div>
          <p className="aside-text">
            {level.next ? `${level.toNext} more points to reach ${level.next.name}.` : "You have reached the highest level. Thank you!"}
          </p>
          <ul className="impact-card__list">
            <li><strong>{stats.reports}</strong> reports accepted (5 points each)</li>
            <li><strong>{stats.resolved}</strong> resolved (15 points each)</li>
            <li><strong>{stats.supports_given}</strong> reports you supported (2 points each)</li>
            <li><strong>{stats.supports_received}</strong> supports you received (1 point each, up to 50)</li>
          </ul>
          <p className="field__hint">Reports earn points once they are verified, so spam does not count.</p>
        </>
      )}
    </section>
  );
}
