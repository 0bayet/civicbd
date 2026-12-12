import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EyeOff, Eye, Trash2 } from "lucide-react";
import { COMMENT_PAGE_SIZE, fetchAdminComments, moderateComment } from "@/lib/adminComments";
import {
  COMMENT_FILTERS,
  MODERATION_REASON_MAX,
  flagLabel,
  friendlyModerationError,
  moderationActions,
} from "@/lib/commentHelpers";
import { formatRef } from "@/lib/reportHelpers";
import { formatDate } from "@/lib/format";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";

function CommentRow({ comment, onDone }) {
  const [pending, setPending] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const actions = moderationActions(comment);

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: failure } = await moderateComment({ commentId: comment.id, action, reason });
      if (failure) {
        setError(friendlyModerationError(failure));
        return;
      }
      setPending("");
      setReason("");
      onDone();
    } catch {
      setError(friendlyModerationError({ name: "AuthRetryableFetchError" }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="admin-comment">
      <div className="admin-comment__head">
        <span className={`badge ${comment.status === "hidden" ? "user-badge user-badge--blocked" : "user-badge"}`}>
          {comment.status === "hidden" ? "Hidden" : "Visible"}
        </span>
        <span className="aside-text">{flagLabel(comment.flag_count)}</span>
        <span className="aside-text">
          {comment.author_name}
          {comment.author_blocked ? " (blocked)" : ""} · {formatDate(comment.created_at.slice(0, 10))}
        </span>
        <Link className="link-arrow" to={`/admin/reports/${comment.report_id}`}>
          {formatRef(comment.ref_no)}
        </Link>
      </div>
      <p className="admin-comment__body" translate="no">{comment.body}</p>
      {comment.status === "hidden" && comment.hidden_reason && <p className="aside-text">Reason: {comment.hidden_reason}</p>}

      {pending ? (
        <div className="admin-panel">
          <FormField
            id={`reason-${comment.id}`}
            label={pending === "delete" ? "Reason for deleting" : "Reason for hiding"}
            optional
            count={reason.length}
            max={MODERATION_REASON_MAX}
            hint={pending === "delete" ? "Deleting is permanent. The reason is saved in the activity log." : "Shown only to administrators."}
          >
            {(props) => (
              <input {...props} className="input" type="text" maxLength={MODERATION_REASON_MAX} value={reason} onChange={(event) => setReason(event.target.value)} />
            )}
          </FormField>
          <div className="form-actions">
            <Button variant={pending === "delete" ? "danger" : "secondary"} disabled={busy} onClick={() => run(pending)}>
              {busy ? "Saving…" : pending === "delete" ? "Delete comment" : "Hide comment"}
            </Button>
            <Button variant="ghost" onClick={() => setPending("")}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="admin-comment__actions">
          {actions.includes("hide") && (
            <Button size="sm" variant="secondary" icon={EyeOff} onClick={() => setPending("hide")}>
              Hide
            </Button>
          )}
          {actions.includes("restore") && (
            <Button size="sm" variant="secondary" icon={Eye} disabled={busy} onClick={() => run("restore")}>
              {busy ? "Saving…" : "Restore"}
            </Button>
          )}
          {actions.includes("delete") && (
            <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setPending("delete")}>
              Delete
            </Button>
          )}
        </div>
      )}
      {error && (
        <Alert variant="error" role="alert">
          {error}
        </Alert>
      )}
    </li>
  );
}

export default function AdminComments() {
  const [filter, setFilter] = useState("flagged");
  const [offset, setOffset] = useState(0);
  const [state, setState] = useState({ loading: true, error: false, comments: [], total: 0, summary: null });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: false }));
    try {
      const result = await fetchAdminComments({ filter, offset });
      setState({ loading: false, error: Boolean(result.error), comments: result.comments, total: result.total, summary: result.summary });
    } catch {
      setState({ loading: false, error: true, comments: [], total: 0, summary: null });
    }
  }, [filter, offset]);

  useEffect(() => {
    load();
  }, [load]);

  const { summary } = state;

  return (
    <section aria-labelledby="comments-admin-title" className="admin-queue">
      <h2 className="visually-hidden" id="comments-admin-title">
        Comments
      </h2>

      {summary && (
        <p className="aside-text" role="status">
          {summary.visible} visible · {summary.hidden} hidden · {summary.flagged} reported by people
        </p>
      )}

      <div className="admin-filters">
        <div className="admin-filters__field">
          <label className="field__label" htmlFor="comment-filter">
            Show
          </label>
          <select
            id="comment-filter"
            className="select"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setOffset(0);
            }}
          >
            {COMMENT_FILTERS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {state.error ? (
        <>
          <Alert variant="error" role="alert" title="We could not load the comments">
            Check your connection. If this keeps happening, make sure the Phase 6 SQL was run.
          </Alert>
          <div>
            <Button onClick={load}>Try again</Button>
          </div>
        </>
      ) : state.loading ? (
        <p className="aside-text" role="status">
          Loading comments…
        </p>
      ) : (
        <>
          {state.comments.length === 0 ? (
            <p className="aside-text">{filter === "flagged" ? "No comments are waiting for review." : "No comments to show."}</p>
          ) : (
            <ul className="admin-comment-list">
              {state.comments.map((item) => (
                <CommentRow key={`${item.id}-${item.status}`} comment={item} onDone={load} />
              ))}
            </ul>
          )}

          <div className="admin-pager">
            <span className="aside-text">
              {state.total === 0 ? 0 : offset + 1}–{Math.min(offset + COMMENT_PAGE_SIZE, state.total)} of {state.total}
            </span>
            <Button variant="secondary" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - COMMENT_PAGE_SIZE))}>
              Previous
            </Button>
            <Button variant="secondary" size="sm" disabled={offset + COMMENT_PAGE_SIZE >= state.total} onClick={() => setOffset(offset + COMMENT_PAGE_SIZE)}>
              Next
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
