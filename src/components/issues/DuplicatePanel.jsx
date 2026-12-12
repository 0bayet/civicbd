import { useCallback, useEffect, useState } from "react";
import { Link2, Check, X } from "lucide-react";
import { fetchDuplicateLinks, disputeDuplicate, reviewDuplicate, linkDuplicate } from "@/lib/duplicateApi";
import { formatRef } from "@/lib/reportHelpers";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import StatusBadge from "../ui/StatusBadge";

const STATE_LABELS = {
  suggested: "Possible duplicate",
  confirmed: "Confirmed duplicate",
  disputed: "Disputed by the reporter",
  dismissed: "Not a duplicate",
};
const STATE_TONE = { suggested: "pill--info", confirmed: "pill--warn", disputed: "", dismissed: "pill--ok" };

function errorText(error) {
  const message = String(error?.message || "").toLowerCase();
  if (message.includes("no report has that number")) return "No report has that reference number.";
  if (message.includes("duplicate of itself")) return "A report cannot be a duplicate of itself.";
  if (message.includes("why it is a different")) return "Tell us why it is a different issue (at least 5 characters).";
  if (message.includes("links are not allowed")) return "Links are not allowed in the reason.";
  if (message.includes("administrator")) return "Only administrators can do that.";
  return "That could not be saved. Please try again.";
}

export default function DuplicatePanel({ reportId, mode = "owner", onChanged }) {
  const [links, setLinks] = useState(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });
  const [ref, setRef] = useState("");
  const [reasonFor, setReasonFor] = useState("");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    const { links: found } = await fetchDuplicateLinks(reportId);
    setLinks(found);
  }, [reportId]);

  useEffect(() => {
    setLinks(null);
    load();
  }, [load]);

  async function run(key, action, success) {
    if (busy) return;
    setBusy(key);
    setMessage({ type: "", text: "" });
    try {
      const { error } = await action();
      if (error) setMessage({ type: "error", text: errorText(error) });
      else {
        setMessage({ type: "success", text: success });
        setReasonFor("");
        setReason("");
        await load();
        onChanged?.();
      }
    } catch {
      setMessage({ type: "error", text: "We could not reach the server. Check your internet connection and try again." });
    }
    setBusy("");
  }

  function submitLink(event) {
    event.preventDefault();
    const digits = ref.replace(/\D/g, "");
    if (!digits) return setMessage({ type: "error", text: "Enter a reference number such as CBD-00042." });
    run("link", () => linkDuplicate(reportId, Number(digits)), "Linked. The report now points at its original.").then(() => setRef(""));
  }

  if (links === null) return null;
  const admin = mode === "admin";
  const shown = admin ? links : links.filter((link) => link.direction === "duplicate_of");
  if (!admin && shown.length === 0) return null;

  return (
    <section className="card card--padded dup-panel" aria-labelledby={`dup-title-${mode}`}>
      <h2 className="card__title" id={`dup-title-${mode}`}>
        <Link2 size={18} aria-hidden="true" /> {admin ? "Duplicate links" : "Possible duplicates"}
      </h2>
      {!admin && <p className="aside-text">We found reports that look like this one. If they are about a different problem, tell us.</p>}
      {shown.length === 0 && <p className="aside-text">No matches were recorded for this report.</p>}
      <ul className="dup-panel__list">
        {shown.map((link) => (
          <li key={link.id} className="dup-panel__item">
            <div className="similar__top">
              <span className={`pill ${STATE_TONE[link.state] ?? ""}`}>{STATE_LABELS[link.state] ?? link.state}</span>
              {link.direction === "has_duplicate" && <span className="pill">Duplicate of this report</span>}
              <StatusBadge status={link.other.status} />
              {Number.isFinite(Number(link.score)) && <span className="similar__ref">{Math.round(Number(link.score) * 100)}% match</span>}
            </div>
            <p className="similar__title">
              {formatRef(link.other.ref_no)} · {link.other.title}
            </p>
            <p className="aside-text">{link.other.location_text}</p>
            {link.dispute_reason && <p className="aside-text">Reporter said: “{link.dispute_reason}”</p>}

            {admin && (link.state === "suggested" || link.state === "disputed") && link.direction === "duplicate_of" && (
              <div className="similar__actions">
                <Button size="sm" icon={Check} disabled={Boolean(busy)} onClick={() => run(link.id, () => reviewDuplicate(link.id, "confirm"), "Confirmed. The report is now linked to its original.")}>
                  Confirm duplicate
                </Button>
                <Button size="sm" variant="secondary" icon={X} disabled={Boolean(busy)} onClick={() => run(link.id, () => reviewDuplicate(link.id, "dismiss"), "Marked as not a duplicate.")}>
                  Not a duplicate
                </Button>
              </div>
            )}
            {admin && link.state === "confirmed" && link.direction === "duplicate_of" && (
              <div className="similar__actions">
                <Button size="sm" variant="secondary" icon={X} disabled={Boolean(busy)} onClick={() => run(link.id, () => reviewDuplicate(link.id, "dismiss"), "The link was removed.")}>
                  Remove link
                </Button>
              </div>
            )}

            {!admin && (link.state === "suggested" || link.state === "confirmed") && (
              reasonFor === link.id ? (
                <div className="resolution__form">
                  <label className="field__label" htmlFor={`dup-reason-${link.id}`}>
                    Why is it a different issue? {link.state === "confirmed" ? "" : "(optional)"}
                  </label>
                  <textarea id={`dup-reason-${link.id}`} className="textarea" rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
                  <div className="resolution__buttons">
                    <Button size="sm" disabled={Boolean(busy)} onClick={() => run(link.id, () => disputeDuplicate(link.id, reason), "Thanks. We will take a look.")}>
                      Send
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setReasonFor("")}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="similar__actions">
                  <Button size="sm" variant="secondary" icon={X} onClick={() => { setReasonFor(link.id); setReason(""); }}>
                    Not the same issue
                  </Button>
                </div>
              )
            )}
          </li>
        ))}
      </ul>

      {admin && (
        <form onSubmit={submitLink} noValidate className="resolution__form">
          <label className="field__label" htmlFor="dup-ref">
            Link this report to an original
          </label>
          <div className="dup-panel__link">
            <input id="dup-ref" className="input" type="text" placeholder="CBD-00042" value={ref} maxLength={16} onChange={(event) => setRef(event.target.value)} />
            <Button type="submit" variant="secondary" disabled={Boolean(busy)}>
              Link
            </Button>
          </div>
        </form>
      )}
      {message.text && (
        <Alert variant={message.type} role={message.type === "error" ? "alert" : "status"}>
          {message.text}
        </Alert>
      )}
    </section>
  );
}
