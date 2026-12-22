import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowBigUp, ThumbsUp, ThumbsDown, Flag, MessageCircle, Pin, PinOff, BadgeCheck, Trash2, EyeOff, Pencil, VolumeX, Link2, Trophy } from "lucide-react";
import {
  adminDeleteMessage,
  adminPinMessage,
  adminSetMessageHidden,
  communityImageUrl,
  deleteOwnMessage,
  editMessage,
  muteAuthor,
  fetchReplies,
  flagMessage,
  setUpvote,
  setVote,
} from "@/lib/community";
import {
  REASON_MAX,
  applyUpvote,
  applyVote,
  categoryById,
  divisionById,
  canEditMessage,
  heroBadge,
  canShowPinButton,
  mediaKindFromPath,
  validateMessage,
  friendlyCommunityError,
  timeAgo,
  validateReason,
} from "@/lib/communityHelpers";
import { formatRef } from "@/lib/reportHelpers";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import MessageComposer from "./MessageComposer";

export default function MessageCard({ message, permission, isAdmin, isReply = false, onGone, onReplyCountChange, onTag, onMuted }) {
  const [m, setM] = useState(message);
  const [notice, setNotice] = useState({ kind: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [voting, setVoting] = useState(false);
  const [flagged, setFlagged] = useState(false);
  const [mode, setMode] = useState("");
  const [reason, setReason] = useState("");
  const [draft, setDraft] = useState(message.body);
  const [reasonError, setReasonError] = useState("");
  const [replies, setReplies] = useState({ open: false, loading: false, error: false, items: [] });

  useEffect(() => {
    setM(message);
  }, [message]);

  const canAct = permission === "allowed";
  const showNotice = (kind, text) => setNotice({ kind, text });

  async function toggleUpvote() {
    if (!canAct || m.is_mine || voting) return;
    const previous = m;
    setM(applyUpvote(m, !m.i_upvoted));
    setNotice({ kind: "", text: "" });
    setVoting(true);
    try {
      const { error } = await setUpvote(m.id, !previous.i_upvoted);
      if (error) {
        setM(previous);
        showNotice("error", friendlyCommunityError(error, "vote"));
      }
    } catch {
      setM(previous);
      showNotice("error", friendlyCommunityError({ name: "AuthRetryableFetchError" }, "vote"));
    } finally {
      setVoting(false);
    }
  }

  async function vote(value) {
    if (!canAct || voting) return;
    const previous = m;
    const next = (Number(m.my_vote) || 0) === value ? 0 : value;
    setM(applyVote(m, next));
    setNotice({ kind: "", text: "" });
    setVoting(true);
    try {
      const { error } = await setVote(m.id, next, Number(previous.my_vote) || 0);
      if (error) {
        setM(previous);
        showNotice("error", friendlyCommunityError(error, "vote"));
      }
    } catch {
      setM(previous);
      showNotice("error", friendlyCommunityError({ name: "AuthRetryableFetchError" }, "vote"));
    } finally {
      setVoting(false);
    }
  }

  async function run(task, onDone) {
    if (busy) return;
    setBusy(true);
    setNotice({ kind: "", text: "" });
    try {
      const { error } = await task();
      if (error) {
        showNotice("error", friendlyCommunityError(error, "delete"));
        return;
      }
      onDone();
    } catch {
      showNotice("error", friendlyCommunityError({ name: "AuthRetryableFetchError" }, "delete"));
    } finally {
      setBusy(false);
    }
  }

  function removeOwn() {
    run(() => deleteOwnMessage(m.id, m.image_path), () => onGone?.(m.id));
  }

  function report() {
    run(
      () => flagMessage(m.id),
      () => {
        setFlagged(true);
        showNotice("success", "Thank you. A moderator will look at this message.");
      }
    );
  }

  function togglePin() {
    run(
      () => adminPinMessage(m.id, !m.pinned),
      () => {
        setM({ ...m, pinned: !m.pinned });
        showNotice("success", m.pinned ? "Unpinned." : "Pinned to the top of this division.");
        onGone?.(null, true);
      }
    );
  }

  function confirmModeration(event) {
    event.preventDefault();
    const problem = validateReason(reason, mode === "hide" ? "hiding this message" : "deleting this message");
    setReasonError(problem);
    if (problem) return;
    const task = mode === "hide" ? () => adminSetMessageHidden(m.id, true, reason) : () => adminDeleteMessage(m.id, reason);
    run(task, () => onGone?.(m.id));
  }

  async function saveEdit(event) {
    event.preventDefault();
    const problem = validateMessage(draft);
    if (problem) {
      showNotice("error", problem);
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const { error, fresh } = await editMessage(m.id, draft);
      if (error) {
        showNotice("error", friendlyCommunityError(error, "edit"));
        return;
      }
      setM({ ...m, body: fresh?.body ?? draft.trim(), edited_at: fresh?.edited_at ?? new Date().toISOString() });
      setMode("");
      setNotice({ kind: "", text: "" });
    } catch {
      showNotice("error", friendlyCommunityError({ name: "AuthRetryableFetchError" }, "edit"));
    } finally {
      setBusy(false);
    }
  }

  function mute() {
    run(
      () => muteAuthor(m.id),
      () => onMuted?.()
    );
  }

  async function toggleReplies() {
    if (replies.open) {
      setReplies((current) => ({ ...current, open: false }));
      return;
    }
    setReplies({ open: true, loading: true, error: false, items: replies.items });
    try {
      const { replies: items, error } = await fetchReplies(m.id);
      setReplies({ open: true, loading: false, error: Boolean(error), items });
    } catch {
      setReplies({ open: true, loading: false, error: true, items: [] });
    }
  }

  function replyPosted(reply) {
    if (reply) setReplies((current) => ({ ...current, items: [...current.items, reply] }));
    setM((current) => ({ ...current, reply_count: current.reply_count + 1 }));
    onReplyCountChange?.();
  }

  function replyGone(id) {
    setReplies((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }));
    setM((current) => ({ ...current, reply_count: Math.max(0, current.reply_count - 1) }));
  }

  return (
    <article className={`message${m.pinned ? " message--pinned" : ""}${isReply ? " message--reply" : ""}${m.is_official ? " message--official" : ""}`}>
      {m.pinned && (
        <p className="message__pin">
          <Pin size={14} aria-hidden="true" /> Pinned by the CivicBD team
        </p>
      )}
      <div className="message__avatar" aria-hidden="true">
        {(m.is_mine ? "Y" : m.author_name || "?").trim().charAt(0).toUpperCase()}
      </div>
      <div className="message__main">
        <header className="message__head">
          <span className="message__author">
            {m.is_mine ? "You" : m.author_name}
            {m.is_official && (
              <span className="badge-pill badge-pill--admin" title="CivicBD team">
                <BadgeCheck size={14} aria-hidden="true" /> Admin
              </span>
            )}
            {!m.is_official && heroBadge(m.hero_tier) && (
              <span className={`badge-pill badge-pill--hero badge-pill--${m.hero_tier}`} title="Top Civic Hero">
                <Trophy size={13} aria-hidden="true" /> {heroBadge(m.hero_tier).label}
              </span>
            )}
          </span>
          <time className="message__time" dateTime={m.created_at} title={new Date(m.created_at).toLocaleString("en-GB")}>
            · {timeAgo(m.created_at)}
          </time>
        </header>

        {mode === "edit" ? (
          <form onSubmit={saveEdit} noValidate className="message__edit">
            <label className="visually-hidden" htmlFor={`edit-${m.id}`}>
              Edit your message
            </label>
            <textarea id={`edit-${m.id}`} className="textarea" rows={3} value={draft} onChange={(event) => setDraft(event.target.value)} translate="no" />
            <div className="form-actions">
              <Button type="submit" size="sm" disabled={busy}>
                {busy ? "Saving…" : "Save"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setMode("")}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <p className="message__body" translate="no">
            {m.body}
            {m.edited_at && <span className="message__edited"> (edited)</span>}
          </p>
        )}

        {m.image_path && (
          <div className="message__media">
            {mediaKindFromPath(m.image_path) === "video" ? (
              <video src={communityImageUrl(m.image_path)} controls preload="metadata" />
            ) : (
              <img src={communityImageUrl(m.image_path)} alt="Photo shared with this post" loading="lazy" />
            )}
          </div>
        )}

        {m.report_id && m.report_title && (
          <Link className="message__report" to={`/issues/${m.report_id}`}>
            <Link2 size={16} aria-hidden="true" />
            <span translate="no">
              {formatRef(m.report_ref)} · {m.report_title}
            </span>
            {m.report_status && <span className="tag">{String(m.report_status).replace("_", " ")}</span>}
          </Link>
        )}

        {(m.division || m.category) && (
          <div className="message__tags">
            {m.division && (
              <button type="button" className="tag tag--division" onClick={() => onTag?.({ division: m.division })}>
                #{divisionById(m.division)?.name ?? m.division}
              </button>
            )}
            {m.category && (
              <button type="button" className="tag tag--category" onClick={() => onTag?.({ category: m.category })}>
                #{categoryById(m.category)?.label ?? m.category}
              </button>
            )}
          </div>
        )}

        <div className="message__actions">
        {!isReply && (
          <button type="button" className="message__link" aria-expanded={replies.open} onClick={toggleReplies}>
            <MessageCircle size={16} aria-hidden="true" /> {m.reply_count > 0 ? `${m.reply_count} ${m.reply_count === 1 ? "reply" : "replies"}` : "Reply"}
          </button>
        )}

        <button
          type="button"
          className={`vote vote--up${m.i_upvoted ? " vote--on" : ""}`}
          aria-pressed={Boolean(m.i_upvoted)}
          aria-label={`Upvote, ${m.upvotes} ${m.upvotes === 1 ? "upvote" : "upvotes"}`}
          disabled={!canAct || m.is_mine}
          title={!canAct ? "Log in to upvote" : m.is_mine ? "You cannot upvote your own message" : undefined}
          onClick={toggleUpvote}
        >
          <ArrowBigUp size={19} aria-hidden="true" />
          <span>{m.upvotes}</span>
        </button>
        <button
          type="button"
          className={`vote vote--like${m.my_vote === 1 ? " vote--on" : ""}`}
          aria-pressed={m.my_vote === 1}
          aria-label={`Like, ${m.likes} ${m.likes === 1 ? "like" : "likes"}`}
          disabled={!canAct}
          title={canAct ? undefined : "Log in to like"}
          onClick={() => vote(1)}
        >
          <ThumbsUp size={17} aria-hidden="true" />
          <span>{m.likes}</span>
        </button>
        <button
          type="button"
          className={`vote vote--dislike${m.my_vote === -1 ? " vote--on" : ""}`}
          aria-pressed={m.my_vote === -1}
          aria-label={`Dislike, ${m.dislikes} ${m.dislikes === 1 ? "dislike" : "dislikes"}`}
          disabled={!canAct}
          title={canAct ? undefined : "Log in to dislike"}
          onClick={() => vote(-1)}
        >
          <ThumbsDown size={17} aria-hidden="true" />
          <span>{m.dislikes}</span>
        </button>

        {canAct && !m.is_mine && !flagged && (
          <button type="button" className="message__link" onClick={report} disabled={busy}>
            <Flag size={15} aria-hidden="true" /> Report
          </button>
        )}

        {m.is_mine && canEditMessage(m) && mode !== "edit" && (
          <button
            type="button"
            className="message__link"
            onClick={() => {
              setDraft(m.body);
              setMode("edit");
            }}
          >
            <Pencil size={15} aria-hidden="true" /> Edit
          </button>
        )}

        {canAct && !m.is_mine && !isReply && !m.is_official && (
          <button type="button" className="message__link" onClick={mute} disabled={busy}>
            <VolumeX size={15} aria-hidden="true" /> Mute
          </button>
        )}

        {m.is_mine && mode !== "own" && (
          <button type="button" className="message__link" onClick={() => setMode("own")}>
            <Trash2 size={15} aria-hidden="true" /> Delete
          </button>
        )}

        {canShowPinButton(m, isAdmin) && (
          <button type="button" className="message__link message__link--admin" onClick={togglePin} disabled={busy}>
            {m.pinned ? <PinOff size={15} aria-hidden="true" /> : <Pin size={15} aria-hidden="true" />} {m.pinned ? "Unpin" : "Pin"}
          </button>
        )}
        {isAdmin && !m.is_mine && (
          <>
            <button type="button" className="message__link message__link--admin" onClick={() => setMode(mode === "hide" ? "" : "hide")}>
              <EyeOff size={15} aria-hidden="true" /> Hide
            </button>
            <button type="button" className="message__link message__link--admin" onClick={() => setMode(mode === "delete" ? "" : "delete")}>
              <Trash2 size={15} aria-hidden="true" /> Remove
            </button>
          </>
        )}
      </div>

      {mode === "own" && (
        <div className="message__confirm" role="group" aria-label="Confirm delete">
          <span className="aside-text">Delete this message{!isReply ? " and its replies" : ""}?</span>
          <Button size="sm" className="btn--danger" disabled={busy} onClick={removeOwn}>
            {busy ? "Deleting…" : "Yes, delete"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMode("")}>
            Cancel
          </Button>
        </div>
      )}

      {(mode === "hide" || mode === "delete") && (
        <form className="message__confirm message__confirm--form" onSubmit={confirmModeration} noValidate>
          <label className="field__label" htmlFor={`reason-${m.id}`}>
            {mode === "hide" ? "Reason for hiding" : "Reason for deleting permanently"}
          </label>
          <input
            id={`reason-${m.id}`}
            className="input"
            type="text"
            maxLength={REASON_MAX}
            value={reason}
            aria-invalid={reasonError ? "true" : undefined}
            onChange={(event) => setReason(event.target.value)}
          />
          {reasonError && <p className="field__error">{reasonError}</p>}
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

      {notice.text && (
        <Alert variant={notice.kind === "success" ? "success" : "error"} role={notice.kind === "success" ? "status" : "alert"}>
          {notice.text}
        </Alert>
      )}

      {!isReply && replies.open && (
        <div className="message__replies">
          {replies.loading ? (
            <p className="aside-text" role="status">
              Loading replies…
            </p>
          ) : replies.error ? (
            <Alert variant="error" role="alert">
              Replies could not be loaded. Close and open them again.
            </Alert>
          ) : (
            replies.items.map((reply) => (
              <MessageCard key={reply.id} message={reply} permission={permission} isAdmin={isAdmin} isReply onGone={replyGone} />
            ))
          )}
          {permission === "allowed" && (
            <MessageComposer
              parentId={m.id}
              label="Write a reply"
              placeholder="Reply to this message"
              rows={2}
              autoFocus
              onPosted={replyPosted}
            />
          )}
          {permission === "login" && (
            <Button href="/login" variant="secondary" size="sm">
              Log in to reply
            </Button>
          )}
        </div>
      )}
      </div>
    </article>
  );
}
