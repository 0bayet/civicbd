import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Lightbulb, ThumbsUp, Undo2, X, Check } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import usePublicIssues from "@/hooks/usePublicIssues";
import { findSimilarReports } from "@/lib/duplicates";
import { setSupport } from "@/lib/publicIssues";
import StatusBadge from "../ui/StatusBadge";
import Button from "../ui/Button";

function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function SimilarReports({ draft, disputes, onDisputesChange, onMatches }) {
  const { user } = useAuth();
  const { issues, loading } = usePublicIssues();
  const settled = useDebounced(
    { title: draft.title, category: draft.category, location: draft.location, latitude: draft.latitude, longitude: draft.longitude },
    500
  );
  const [supported, setSupported] = useState({});
  const [busyId, setBusyId] = useState("");
  const [problem, setProblem] = useState("");

  const matches = useMemo(() => (loading ? [] : findSimilarReports(settled, issues)), [settled, issues, loading]);

  useEffect(() => {
    onMatches?.(matches);
  }, [matches]);

  if (matches.length === 0) return null;
  const open = matches.filter((match) => !(match.issue.id in disputes));
  const saved = (match) => match.issue.source === "db";

  function dispute(id) {
    onDisputesChange({ ...disputes, [id]: "" });
  }
  function undo(id) {
    const next = { ...disputes };
    delete next[id];
    onDisputesChange(next);
  }
  function disputeAll() {
    onDisputesChange({ ...disputes, ...Object.fromEntries(open.map((match) => [match.issue.id, ""])) });
  }

  async function support(issue) {
    if (busyId) return;
    setBusyId(issue.id);
    setProblem("");
    const { error } = await setSupport(issue.id, true);
    if (error) setProblem("Your support could not be saved. Please try again.");
    else setSupported((current) => ({ ...current, [issue.id]: true }));
    setBusyId("");
  }

  return (
    <section className="similar card card--padded" aria-labelledby="similar-title" aria-live="polite">
      <div className="similar__head">
        <h2 className="card__title" id="similar-title">
          <Lightbulb size={18} aria-hidden="true" />
          {matches.length === 1 ? "A similar report already exists" : "Similar reports already exist"}
        </h2>
        {open.length > 0 && (
          <Button variant="ghost" size="sm" icon={X} onClick={disputeAll}>
            None of these match
          </Button>
        )}
      </div>
      <p className="aside-text">
        Supporting an existing report helps more than sending a second one. If a match is wrong, tell us and carry on.
      </p>
      {problem && <p className="field__error" role="alert">{problem}</p>}
      <ul className="similar__list">
        {matches.map((match) => {
          const { issue, reasons, percent, confidence } = match;
          const disputed = issue.id in disputes;
          return (
            <li key={issue.id} className={disputed ? "similar__item is-disputed" : "similar__item"}>
              <div className="similar__top">
                <StatusBadge status={issue.status} />
                <span className="similar__ref">{issue.ref ?? issue.id}</span>
                <span className={confidence === "high" ? "pill pill--warn" : "pill"}>{percent}% match</span>
                <span className="similar__support">
                  <ThumbsUp size={14} aria-hidden="true" /> {issue.supporters ?? 0}
                  <span className="visually-hidden"> supporters</span>
                </span>
              </div>
              <p className="similar__title">{issue.title}</p>
              <p className="aside-text">{issue.location}</p>
              {reasons.length > 0 && (
                <ul className="similar__reasons" aria-label="Why this looks similar">
                  {reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              )}
              {disputed ? (
                <p className="similar__actions">
                  <span className="aside-text">Marked as a different issue.</span>
                  <Button variant="ghost" size="sm" icon={Undo2} onClick={() => undo(issue.id)}>
                    Undo
                  </Button>
                </p>
              ) : (
                <div className="similar__actions">
                  {saved(match) && user && (
                    <Button
                      size="sm"
                      icon={supported[issue.id] ? Check : ThumbsUp}
                      disabled={supported[issue.id] || busyId === issue.id}
                      onClick={() => support(issue)}
                    >
                      {supported[issue.id] ? "You support this" : "Support this report"}
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" icon={X} onClick={() => dispute(issue.id)}>
                    Not the same issue
                  </Button>
                  <a className="link-arrow" href={`/issues/${issue.id}`} target="_blank" rel="noopener noreferrer">
                    Open <ExternalLink size={14} aria-hidden="true" />
                    <span className="visually-hidden"> (opens in a new tab)</span>
                  </a>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
