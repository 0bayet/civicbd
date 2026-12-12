import { useCallback, useEffect, useState } from "react";
import { Star, CheckCircle2, RotateCcw } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getResolutionContext, confirmResolution, reopenReport, rateResolution } from "@/lib/resolution";
import {
  RATING_LABELS,
  FEEDBACK_MAX,
  REOPEN_REASON_MAX,
  validateRating,
  validateReopenReason,
  verificationLabel,
  reopenedLabel,
  ratingSummary,
  distributionBars,
  friendlyResolutionError,
} from "@/lib/resolutionHelpers";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import BeforeAfter from "../home/BeforeAfter";

function Stars({ value, size = 16 }) {
  return (
    <span className="stars" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= Math.round(value) ? "is-on" : undefined} />
      ))}
    </span>
  );
}

export default function ResolutionVerification({ reportId, title, status, before, after, onChanged }) {
  const { user } = useAuth();
  const [ctx, setCtx] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [reason, setReason] = useState("");
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");

  const load = useCallback(async () => {
    const { context } = await getResolutionContext(reportId);
    setCtx(context);
    setStars(context?.mine?.rating ?? 0);
    setComment(context?.mine?.comment ?? "");
  }, [reportId]);

  useEffect(() => {
    setCtx(null);
    setMessage({ type: "", text: "" });
    setReopening(false);
    load();
  }, [load, user?.id, status]);

  if (!ctx) return null;
  const resolved = ctx.status === "resolved";
  if (!resolved && !ctx.reopen_count) return null;

  async function run(action, success) {
    if (busy) return;
    setBusy(true);
    setMessage({ type: "", text: "" });
    try {
      const { error } = await action();
      if (error) {
        setMessage({ type: "error", text: friendlyResolutionError(error) });
        return false;
      }
      setMessage({ type: "success", text: success });
      await load();
      onChanged?.();
      return true;
    } catch {
      setMessage({ type: "error", text: "We could not reach the server. Check your internet connection and try again." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitReopen(event) {
    event.preventDefault();
    const problem = validateReopenReason(reason);
    if (problem) return setMessage({ type: "error", text: problem });
    const ok = await run(() => reopenReport(reportId, reason), "Thanks. The report is open again and the team has been told.");
    if (ok) {
      setReopening(false);
      setReason("");
    }
  }

  async function submitRating(event) {
    event.preventDefault();
    const problem = validateRating(stars, comment);
    if (problem) return setMessage({ type: "error", text: problem });
    await run(() => rateResolution(reportId, stars, comment), ctx.mine ? "Your rating was updated." : "Thanks for rating the fix.");
  }

  const bars = distributionBars(ctx.distribution);
  const shownStars = hover || stars;
  const reopened = reopenedLabel(ctx.reopen_count);

  return (
    <section className="card card--padded resolution" aria-labelledby="resolution-title">
      <div className="resolution__head">
        <h2 className="card__title" id="resolution-title">
          {resolved ? "Resolution" : "Previous resolution"}
        </h2>
        {reopened && <span className="pill pill--warn">{reopened}</span>}
      </div>

      {resolved && (
        <p className={ctx.verification === "confirmed" ? "resolution__status is-confirmed" : "resolution__status"}>
          <CheckCircle2 size={16} aria-hidden="true" /> {verificationLabel({ status: ctx.status, verification: ctx.verification })}
        </p>
      )}

      {resolved && before && after && <BeforeAfter before={before} after={after} label={title} />}
      {resolved && !before && after && <img className="report-photo" src={after} alt={`Photo showing the fix for the report: ${title}`} />}

      {resolved && ctx.resolution_note && (
        <>
          <h3 className="resolution__sub">What was done</h3>
          <p className="detail__text">{ctx.resolution_note}</p>
        </>
      )}

      {resolved && (ctx.can_confirm || ctx.can_reopen) && (
        <div className="resolution__decide">
          <p className="aside-text">You sent this report. Is the problem really fixed?</p>
          {!reopening && (
            <div className="resolution__buttons">
              {ctx.can_confirm && (
                <Button icon={CheckCircle2} disabled={busy} onClick={() => run(() => confirmResolution(reportId), "Thanks for confirming the fix.")}>
                  Yes, it is fixed
                </Button>
              )}
              {ctx.can_reopen && (
                <Button variant="secondary" icon={RotateCcw} disabled={busy} onClick={() => setReopening(true)}>
                  Not fixed, reopen
                </Button>
              )}
            </div>
          )}
          {reopening && (
            <form onSubmit={submitReopen} noValidate className="resolution__form">
              <label className="field__label" htmlFor="reopen-reason">
                What is still wrong?
              </label>
              <textarea
                id="reopen-reason"
                className="textarea"
                rows={3}
                maxLength={REOPEN_REASON_MAX}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
              <div className="resolution__buttons">
                <Button type="submit" disabled={busy}>
                  {busy ? "Saving…" : "Reopen report"}
                </Button>
                <Button variant="ghost" disabled={busy} onClick={() => setReopening(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="resolution__rating">
        <h3 className="resolution__sub">How well was it fixed?</h3>
        <p className="resolution__avg">
          <Stars value={ctx.avg_rating ?? 0} /> <span>{ratingSummary(ctx.avg_rating, ctx.rating_count)}</span>
        </p>
        {ctx.rating_count > 0 && (
          <ul className="rating-bars" aria-label="Rating breakdown">
            {bars.map((bar) => (
              <li key={bar.stars}>
                <span>{bar.stars} star</span>
                <span className="rating-bars__track">
                  <span style={{ width: `${bar.percent}%` }} />
                </span>
                <span>{bar.count}</span>
              </li>
            ))}
          </ul>
        )}

        {ctx.can_rate ? (
          <form onSubmit={submitRating} noValidate className="resolution__form">
            <p className="field__label" id="rate-label">
              {ctx.mine ? "Your rating (you can change it)" : "Rate the fix"}
            </p>
            <div className="star-input" role="radiogroup" aria-labelledby="rate-label" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={stars === n}
                  aria-label={`${n} ${n === 1 ? "star" : "stars"}, ${RATING_LABELS[n]}`}
                  className={n <= shownStars ? "is-on" : undefined}
                  onMouseEnter={() => setHover(n)}
                  onClick={() => setStars(n)}
                >
                  <Star size={26} aria-hidden="true" />
                </button>
              ))}
              <span className="star-input__label">{shownStars ? RATING_LABELS[shownStars] : ""}</span>
            </div>
            <label className="field__label" htmlFor="rate-comment">
              Feedback (optional)
            </label>
            <textarea id="rate-comment" className="textarea" rows={2} maxLength={FEEDBACK_MAX} value={comment} onChange={(event) => setComment(event.target.value)} />
            {stars > 0 && stars <= 2 && ctx.can_reopen && (
              <p className="field__hint">Not happy with the fix? You can also reopen the report above.</p>
            )}
            <div className="resolution__buttons">
              <Button type="submit" disabled={busy || stars === 0}>
                {busy ? "Saving…" : ctx.mine ? "Update rating" : "Send rating"}
              </Button>
            </div>
          </form>
        ) : (
          resolved &&
          (user ? (
            <p className="aside-text">Only the reporter and people who supported this report can rate the fix.</p>
          ) : (
            <p className="aside-text">Sign in to rate the fix if you reported or supported this issue.</p>
          ))
        )}
      </div>

      {message.text && (
        <Alert variant={message.type} role={message.type === "error" ? "alert" : "status"}>
          {message.text}
        </Alert>
      )}
    </section>
  );
}
