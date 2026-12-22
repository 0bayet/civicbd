import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { fetchHotspots } from "@/lib/adminReports";
import { categoryById, divisionById } from "@/lib/communityHelpers";
import { formatDate } from "@/lib/format";
import Alert from "../ui/Alert";

export default function AdminHotspots() {
  const [state, setState] = useState({ loading: true, error: false, data: null });

  useEffect(() => {
    let alive = true;
    fetchHotspots(7, 3)
      .then(({ hotspots, error }) => alive && setState({ loading: false, error: Boolean(error), data: hotspots }))
      .catch(() => alive && setState({ loading: false, error: true, data: null }));
    return () => {
      alive = false;
    };
  }, []);

  const rows = state.data?.rows ?? [];

  return (
    <section className="admin-hotspots" aria-labelledby="hotspots-title">
      <h2 id="hotspots-title" className="admin-insights__heading">
        <Flame size={18} aria-hidden="true" /> Hotspots this week
      </h2>
      {state.loading ? (
        <p className="aside-text" role="status">
          Checking for hotspots…
        </p>
      ) : state.error ? (
        <Alert variant="warning" role="alert">
          Hotspots could not be loaded. Make sure the Phase 10 SQL was run.
        </Alert>
      ) : rows.length === 0 ? (
        <p className="aside-text">No district has 3 or more open reports of the same kind in the last 7 days.</p>
      ) : (
        <ul className="activity">
          {rows.map((row) => (
            <li key={`${row.district}-${row.category}`} className="activity__item">
              <span className="badge badge--pending">{row.reports} reports</span>
              <span className="activity__text">
                <span translate="no">{row.district}</span> · {categoryById(row.category)?.label ?? row.category}
                <span className="activity__title">{divisionById(row.division)?.name ?? row.division}</span>
              </span>
              <time className="activity__time" dateTime={row.latest}>
                {formatDate(String(row.latest).slice(0, 10))}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
