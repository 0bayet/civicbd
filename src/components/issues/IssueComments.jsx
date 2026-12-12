import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Flag, MessageSquare, Send, ShieldCheck, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { addComment, deleteOwnComment, fetchComments, flagComment } from "@/lib/comments";
import {
  COMMENT_MAX,
  commentCountLabel,
  commentPermission,
  friendlyCommentError,
  validateComment,
} from "@/lib/commentHelpers";
import { formatDate } from "@/lib/format";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";

export default function IssueComments({ issue }) {
  const { user, profile } = useAuth();
  const permission = commentPermission({ signedIn: Boolean(user), blocked: Boolean(profile?.is_blocked) });
  const [state, setState] = useState({ loading: true, error: false, comments: [] });
  const [text, setText] = useState("");
  const [textError, setTextError] = useState("");
  const [posting, setPosting] = useState(false);
  const [notice, setNotice] = useState({ kind: "", text: "" });
  const [reported, setReported] = useState(() => new Set());
  const [confirmId, setConfirmId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const { comments, error } = await fetchComments(issue.id);
      setState({ loading: false, error: Boolean(error), comments });
    } catch {
      setState({ loading: false, error: true, comments: [] });
    }
  }, [issue.id]);

  useEffect(() => {
    setState({ loading: true, error: false, comments: [] });
    setReported(new Set());
    setConfirmId(null);
    load();
  }, [load, user?.id]);

  async function submit(event) {
    event.preventDefault();
    if (posting) return;
    const problem = validateComment(text);
    setTextError(problem);
    setNotice({ kind: "", text: "" });
    if (problem) return;
    setPosting(true);
    try {
      const { error } = await addComment(issue.id, text);
      if (error) {
        setNotice({ kind: "error", text: friendlyCommentError(error, "post") });
        return;
      }
      setText("");
      await load();
    } catch {
      setNotice({ kind: "error", text: friendlyCommentError({ name: "AuthRetryableFetchError" }, "post") });
    } finally {
      setPosting(false);
    }
  }

  async function remove(id) {
    if (busyId) return;
    setBusyId(id);
    setNotice({ kind: "", text: "" });
    try {
      const { error } = await deleteOwnComment(id);
      if (error) {
        setNotice({ kind: "error", text: friendlyCommentError(error, "delete") });
        return;
      }
      setConfirmId(null);
      await load();
    } catch {
      setNotice({ kind: "error", text: friendlyCommentError({ name: "AuthRetryableFetchError" }, "delete") });
    } finally {
      setBusyId(null);
    }
  }

  async function report(id) {
    if (busyId) return;
    setBusyId(id);
    setNotice({ kind: "", text: "" });
    try {
      const { result, error } = await flagComment(id);
      if (error) {
        setNotice({ kind: "error", text: friendlyCommentError(error, "flag") });
        return;
      }
      setReported((current) => new Set(current).add(id));
      setNotice({ kind: "success", text: "Thank you. We will look at this comment." });
      if (result?.hidden) await load();
    } catch {
      setNotice({ kind: "error", text: friendlyCommentError({ name: "AuthRetryableFetchError" }, "flag") });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="card card--padded comments" aria-labelledby="comments-title">
      <h2 className="card__title" id="comments-title">
        <MessageSquare size={18} aria-hidden="true" /> Community comments
        {!state.loading && !state.error && <span className="comments__count">{commentCountLabel(state.comments.length)}</span>}
      </h2>
      <p className="aside-text">
        Be respectful and stay on topic. Links are not allowed. Comments that people report may be hidden by a moderator.
      </p>

      {permission === "login" && (
        <Button href="/login" variant="secondary">
          Log in to comment
        </Button>
      )}

      {permission === "blocked" && (
        <Alert variant="warning" title="Your account is restricted">
          You can read comments, but you cannot post or report them.
        </Alert>
      )}

      {permission === "allowed" && (
        <form onSubmit={submit} noValidate className="comments__form">
          <FormField id="comment-text" label="Add a comment" error={textError} count={text.length} max={COMMENT_MAX}>
            {(props) => (
              <textarea
                {...props}
                className="textarea"
                rows={3}
                maxLength={COMMENT_MAX + 50}
                placeholder="Share what you know about this problem"
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  if (textError) setTextError("");
                }}
              />
            )}
          </FormField>
          <div>
            <Button type="submit" icon={Send} disabled={posting} aria-busy={posting}>
              {posting ? "Posting…" : "Post comment"}
            </Button>
          </div>
        </form>
      )}

      {notice.text && (
        <Alert variant={notice.kind === "success" ? "success" : "error"} role={notice.kind === "success" ? "status" : "alert"}>
          {notice.text}
        </Alert>
      )}

      {state.loading ? (
        <p className="aside-text" role="status">
          Loading comments…
        </p>
      ) : state.error ? (
        <>
          <Alert variant="error" role="alert" title="Comments could not be loaded">
            Check your connection. If this keeps happening, make sure the Phase 6 SQL was run.
          </Alert>
          <div>
            <Button onClick={load}>Try again</Button>
          </div>
        </>
      ) : state.comments.length === 0 ? (
        <p className="aside-text">No comments yet. Be the first to add useful information.</p>
      ) : (
        <ul className="comment-list">
          {state.comments.map((item) => (
            <li key={item.id} className="comment">
              <div className="comment__head">
                <span className="comment__author">
                  {item.is_mine ? "You" : item.author_name}
                  {item.is_team && (
                    <span className="badge comment__team">
                      <ShieldCheck size={12} aria-hidden="true" /> CivicBD team
                    </span>
                  )}
                </span>
                <time className="comment__time" dateTime={item.created_at}>
                  {formatDate(item.created_at.slice(0, 10))}
                </time>
              </div>
              <p className="comment__body" translate="no">{item.body}</p>
              {permission !== "login" && (
                <div className="comment__actions">
                  {item.is_mine ? (
                    confirmId === item.id ? (
                      <>
                        <span className="aside-text">Delete this comment?</span>
                        <Button size="sm" variant="danger" disabled={busyId === item.id} onClick={() => remove(item.id)}>
                          {busyId === item.id ? "Deleting…" : "Yes, delete"}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setConfirmId(item.id)}>
                        Delete
                        <span className="visually-hidden"> your comment</span>
                      </Button>
                    )
                  ) : permission === "allowed" ? (
                    reported.has(item.id) ? (
                      <span className="aside-text">Reported</span>
                    ) : (
                      <Button size="sm" variant="ghost" icon={Flag} disabled={busyId === item.id} onClick={() => report(item.id)}>
                        Report
                        <span className="visually-hidden"> comment by {item.author_name}</span>
                      </Button>
                    )
                  ) : null}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {permission === "login" && state.comments.length > 0 && (
        <p className="aside-text">
          <Link to="/login">Log in</Link> to report a comment.
        </p>
      )}
    </section>
  );
}
