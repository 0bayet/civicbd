import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Trophy } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { fetchLeaderboard } from "@/lib/civicPoints";
import { currentMonth, monthLabel, shiftMonth } from "@/lib/civicHelpers";
import { getDistrict } from "@/lib/places";
import Alert from "../ui/Alert";

export default function MonthlyBoard() {
  const now = currentMonth();
  const [month, setMonth] = useState(now);
  const [state, setState] = useState({ loading: true, error: false, board: null });

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let alive = true;
    setState((current) => ({ ...current, loading: true, error: false }));
    fetchLeaderboard(month)
      .then(({ board, error }) => alive && setState({ loading: false, error: Boolean(error), board }))
      .catch(() => alive && setState({ loading: false, error: true, board: null }));
    return () => {
      alive = false;
    };
  }, [month]);

  if (!isSupabaseConfigured) return null;
  const people = state.board?.people ?? [];
  const districts = state.board?.districts ?? [];

  return (
    <section className="panel" aria-labelledby="board-title">
      <div className="board__head">
        <h2 className="panel__title" id="board-title">
          <Trophy size={18} aria-hidden="true" /> Monthly leaderboard
        </h2>
        <div className="board__nav">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <span className="board__month" aria-live="polite">{monthLabel(month)}</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= now} aria-label="Next month">
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {state.error ? (
        <Alert variant="warning" role="alert">The leaderboard could not be loaded. Make sure the Phase 12 SQL was run.</Alert>
      ) : state.loading ? (
        <p className="aside-text" role="status">Loading…</p>
      ) : (
        <div className="stats-two">
          <div>
            <h3 className="board__sub">Top contributors</h3>
            {people.length === 0 ? (
              <p className="aside-text">No points this month yet.</p>
            ) : (
              <ol className="rank-list">
                {people.map((person, index) => (
                  <li key={`${person.name}-${index}`}>
                    <span className="rank-list__pos">{index + 1}</span>
                    <span className="rank-list__name" translate="no">{person.name}</span>
                    <span className="rank-list__num">{person.points} points · {person.reports} reports · {person.resolved} resolved</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div>
            <h3 className="board__sub">Top districts</h3>
            {districts.length === 0 ? (
              <p className="aside-text">No district activity this month yet.</p>
            ) : (
              <ol className="rank-list">
                {districts.map((item, index) => (
                  <li key={item.district}>
                    <span className="rank-list__pos">{index + 1}</span>
                    <span className="rank-list__name" translate="no">{getDistrict(item.district)?.name ?? item.district}</span>
                    <span className="rank-list__num">{item.resolved} resolved · {item.reports} new</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
