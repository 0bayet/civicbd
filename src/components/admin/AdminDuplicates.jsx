import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listOpenDuplicates, reviewDuplicate } from "@/lib/duplicateApi";
import { formatRef } from "@/lib/reportHelpers";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import StatusBadge from "../ui/StatusBadge";

const FILTERS = [
  { id: "open", label: "To review" },
  { id: "confirmed", label: "Confirmed" },
  { id: "dismissed", label: "Dismissed" },
];

export default function AdminDuplicates({ onChanged }) {
  const [filter, setFilter] = useState("open");
  const [state, setState] = useState({ loading: true, error: false, items: [] });
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: false }));
    try {
      const { items, error } = await listOpenDuplicates(filter);
      setState({ loading: false, error: Boolean(error), items });
    } catch {
      setState({ loading: false, error: true, items: [] });
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(item, decision) {
    if (busy) return;
    setBusy(item.id);
    setMessage({ type: "", text: "" });
    try {
      const { error } = await reviewDuplicate(item.id, decision);
      if (error) setMessage({ type: "error", text: "That could not be saved. Please try again." });
      else {
        setMessage({ type: "success", text: decision === "confirm" ? "Confirmed. The report now points at its original." : "Marked as not a duplicate." });
        await load();
        onChanged?.();
      }
    } catch {
      setMessage({ type: "error", text: "We could not reach the server. Check your internet connection and try again." });
    }
    setBusy("");
  }

  return (
    <section aria-labelledby="dups-title" className="admin-queue">
      <h2 className="visually-hidden" id="dups-title">
        Duplicate reports
      </h2>
      <div className="admin-insights__range" role="group" aria-label="Show">
        {FILTERS.map((item) => (
          <button key={item.id} type="button" className="admin-chip" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      {message.text && (
        <Alert variant={message.type} role={message.type === "error" ? "alert" : "status"}>
          {message.text}
        </Alert>
      )}
      {state.error ? (
        <>
          <Alert variant="error" role="alert" title="We could not load the duplicates">
            Check your connection. If this keeps happening, make sure the Phase 7 SQL was run.
          </Alert>
          <div>
            <Button onClick={load}>Try again</Button>
          </div>
        </>
      ) : state.loading ? (
        <p className="aside-text" role="status">
          Loading…
        </p>
      ) : state.items.length === 0 ? (
        <p className="aside-text" role="status">
          Nothing here.
        </p>
      ) : (
        <ul className="dup-panel__list">
          {state.items.map((item) => (
            <li key={item.id} className="card card--padded dup-panel__item">
              <div className="similar__top">
                <span className="pill">{item.state === "disputed" ? "Disputed by the reporter" : item.state === "suggested" ? "Possible duplicate" : item.state}</span>
                <span className="similar__ref">{Math.round(Number(item.score) * 100)}% match</span>
              </div>
              <p className="similar__title">
                <StatusBadge status={item.report.status} />{" "}
                <Link className="link-arrow" to={`/admin/reports/${item.report.id}`}>
                  {formatRef(item.report.ref_no)} · {item.report.title}
                </Link>
              </p>
              <p className="aside-text">may duplicate</p>
              <p className="similar__title">
                <StatusBadge status={item.original.status} />{" "}
                <Link className="link-arrow" to={`/admin/reports/${item.original.id}`}>
                  {formatRef(item.original.ref_no)} · {item.original.title}
                </Link>
              </p>
              {item.dispute_reason && <p className="aside-text">Reporter said: “{item.dispute_reason}”</p>}
              {filter === "open" && (
                <div className="similar__actions">
                  <Button size="sm" disabled={Boolean(busy)} onClick={() => decide(item, "confirm")}>
                    Confirm duplicate
                  </Button>
                  <Button size="sm" variant="secondary" disabled={Boolean(busy)} onClick={() => decide(item, "dismiss")}>
                    Not a duplicate
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
