import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, Pin, PinOff, Trash2 } from "lucide-react";
import { adminDeleteMessage, adminPinMessage, adminSetMessageHidden, fetchAdminCommunityQueue } from "@/lib/community";
import { ADMIN_FILTERS, REASON_MAX, categoryById, divisionById, friendlyCommunityError, timeAgo, validateReason } from "@/lib/communityHelpers";
import Alert from "../ui/Alert";
import Button from "../ui/Button";

function Row({ item, onDone }) {
  const [mode, setMode] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(task) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: failure } = await task();
      if (failure) {
        setError(friendlyCommunityError(failure, "delete"));
        return;
      }
      setMode("");
      setReason("");
      onDone();
    } catch {
      setError(friendlyCommunityError({ name: "AuthRetryableFetchError" }, "delete"));
    } finally {
      setBusy(false);
    }
  }

  function submitReason(event) {
    event.preventDefault();
    const problem = validateReason(reason, mode === "hide" ? "hiding this message" : "deleting this message");
    if (problem) {
      setError(problem);
      return;
    }
    run(mode === "hide" ? () => adminSetMessageHidden(item.id, true, reason) : () => adminDeleteMessage(item.id, reason));
  }

  const hidden = item.status === "hidden";
  return (
    <li className="admin-comment">
      <div className="admin-comment__head">
        <span className={`badge ${hidden ? "user-badge user-badge--blocked" : "user-badge"}`}>{hidden ? "Hidden" : "Visible"}</span>
        {item.pinned && <span className="badge">Pinned</span>}
        {item.parent_id && <span className="badge">Reply</span>}
        <span className="aside-text">{item.flags} {item.flags === 1 ? "report" : "reports"}</span>
        <span className="aside-text">
          {item.author} · {timeAgo(item.created_at)}
        </span>
        <span className="aside-text">{item.upvotes} {item.upvotes === 1 ? "upvote" : "upvotes"}</span>
        {item.division && <span className="tag tag--division">#{divisionById(item.division)?.name ?? item.division}</span>}
        {item.category && <span className="tag tag--category">#{categoryById(item.category)?.label ?? item.category}</span>}
        <Link className="link-arrow" to="/community">
          Open community
        </Link>
      </div>
      <p className="admin-comment__body" translate="no">{item.body}</p>
      <div className="form-actions">
        {!item.parent_id && !hidden && (
          <Button size="sm" variant="secondary" icon={item.pinned ? PinOff : Pin} disabled={busy} onClick={() => run(() => adminPinMessage(item.id, !item.pinned))}>
            {item.pinned ? "Unpin" : "Pin"}
          </Button>
        )}
        {hidden ? (
          <Button size="sm" variant="secondary" icon={Eye} disabled={busy} onClick={() => run(() => adminSetMessageHidden(item.id, false, null))}>
            Restore
          </Button>
        ) : (
          <Button size="sm" variant="secondary" icon={EyeOff} onClick={() => setMode(mode === "hide" ? "" : "hide")}>
            Hide
          </Button>
        )}
        <Button size="sm" variant="secondary" icon={Trash2} onClick={() => setMode(mode === "delete" ? "" : "delete")}>
          Delete
        </Button>
      </div>
      {mode && (
        <form className="message__confirm message__confirm--form" onSubmit={submitReason} noValidate>
          <label className="field__label" htmlFor={`ar-${item.id}`}>
            {mode === "hide" ? "Reason for hiding" : "Reason for deleting permanently"}
          </label>
          <input id={`ar-${item.id}`} className="input" type="text" maxLength={REASON_MAX} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="form-actions">
            <Button type="submit" size="sm" className={mode === "delete" ? "btn--danger" : ""} disabled={busy}>
              {busy ? "Saving…" : mode === "hide" ? "Hide message" : "Delete message"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setMode("")}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {error && (
        <Alert variant="error" role="alert">
          {error}
        </Alert>
      )}
    </li>
  );
}

export default function AdminCommunity() {
  const [filter, setFilter] = useState("flagged");
  const [state, setState] = useState({ loading: true, error: false, items: [] });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: false }));
    try {
      const { items, error } = await fetchAdminCommunityQueue(filter);
      setState({ loading: false, error: Boolean(error), items });
    } catch {
      setState({ loading: false, error: true, items: [] });
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section aria-labelledby="admin-community-title">
      <h2 id="admin-community-title" className="visually-hidden">
        Community moderation
      </h2>
      <p className="aside-text">To post a normal message or pin one, open the Community page. Your posts show as CivicBD team.</p>
      <div className="segmented" role="group" aria-label="Filter messages">
        {ADMIN_FILTERS.map((f) => (
          <button key={f.id} type="button" className="segmented__btn" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      {state.error && (
        <Alert variant="error" role="alert">
          Messages could not be loaded. Run the Phase 8 SQL if you have not, then try again.
        </Alert>
      )}
      {state.loading ? (
        <p className="aside-text" role="status">
          Loading…
        </p>
      ) : state.items.length === 0 && !state.error ? (
        <p className="community-empty">Nothing here.</p>
      ) : (
        <ul className="admin-comment-list">
          {state.items.map((item) => (
            <Row key={item.id} item={item} onDone={load} />
          ))}
        </ul>
      )}
    </section>
  );
}
