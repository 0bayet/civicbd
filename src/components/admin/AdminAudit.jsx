import { useCallback, useEffect, useState } from "react";
import { fetchAuditLog, AUDIT_PAGE_SIZE } from "@/lib/adminUsers";
import { auditLabel } from "@/lib/adminHelpers";
import Alert from "../ui/Alert";
import Button from "../ui/Button";

function when(iso) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function AdminAudit() {
  const [offset, setOffset] = useState(0);
  const [state, setState] = useState({ loading: true, error: false, entries: [] });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: false }));
    try {
      const { entries, error } = await fetchAuditLog({ offset });
      setState({ loading: false, error: Boolean(error), entries });
    } catch {
      setState({ loading: false, error: true, entries: [] });
    }
  }, [offset]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section aria-labelledby="audit-title" className="admin-queue">
      <h2 className="visually-hidden" id="audit-title">
        Activity log
      </h2>
      <p className="aside-text">Every administrator action is recorded here and cannot be edited or deleted.</p>

      {state.error ? (
        <>
          <Alert variant="error" role="alert" title="We could not load the activity log">
            Check your connection. If this keeps happening, make sure the Phase 5B SQL was run.
          </Alert>
          <div>
            <Button onClick={load}>Try again</Button>
          </div>
        </>
      ) : state.loading ? (
        <p className="aside-text" role="status">
          Loading…
        </p>
      ) : (
        <>
          {state.entries.length === 0 ? (
            <p className="aside-text">Nothing has been recorded yet.</p>
          ) : (
            <ul className="activity">
              {state.entries.map((entry) => (
                <li key={entry.id} className="activity__item">
                  <span className={`badge audit-badge audit-badge--${entry.action}`}>{auditLabel(entry.action)}</span>
                  <span className="activity__text">
                    <span>{entry.summary}</span>
                    <span className="activity__title">by {entry.admin}</span>
                  </span>
                  <span className="activity__time">{when(entry.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="admin-pager">
            <Button variant="secondary" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - AUDIT_PAGE_SIZE))}>
              Newer
            </Button>
            <Button variant="secondary" size="sm" disabled={state.entries.length < AUDIT_PAGE_SIZE} onClick={() => setOffset(offset + AUDIT_PAGE_SIZE)}>
              Older
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
