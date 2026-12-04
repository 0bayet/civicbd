import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Lightbulb, ThumbsUp, X } from "lucide-react";
import usePublicIssues from "@/hooks/usePublicIssues";
import { findSimilarReports, isDraftReady, suggestionKey } from "@/lib/duplicates";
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

export default function SimilarReports({ draft }) {
  const { issues, loading } = usePublicIssues();
  const settled = useDebounced(
    { title: draft.title, category: draft.category, location: draft.location, latitude: draft.latitude, longitude: draft.longitude },
    500
  );
  const [dismissed, setDismissed] = useState("");

  const matches = useMemo(() => (loading ? [] : findSimilarReports(settled, issues)), [settled, issues, loading]);
  const key = suggestionKey(matches);

  useEffect(() => {
    if (!isDraftReady(settled)) setDismissed("");
  }, [settled]);

  if (matches.length === 0 || dismissed === key) return null;

  return (
    <section className="similar card card--padded" aria-labelledby="similar-title" aria-live="polite">
      <div className="similar__head">
        <h2 className="card__title" id="similar-title">
          <Lightbulb size={18} aria-hidden="true" />
          {matches.length === 1 ? "A similar report already exists" : "Similar reports already exist"}
        </h2>
        <Button variant="ghost" size="sm" icon={X} onClick={() => setDismissed(key)}>
          These are different
        </Button>
      </div>
      <p className="aside-text">
        Supporting an existing report helps more than sending a second one, and it keeps the list tidy. Check before you continue.
      </p>
      <ul className="similar__list">
        {matches.map(({ issue, reasons }) => (
          <li key={issue.id} className="similar__item">
            <div className="similar__top">
              <StatusBadge status={issue.status} />
              <span className="similar__ref">{issue.ref ?? issue.id}</span>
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
            <a className="link-arrow" href={`/issues/${issue.id}`} target="_blank" rel="noopener noreferrer">
              Open and support this report <ExternalLink size={14} aria-hidden="true" />
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="aside-text">Not the same problem? Choose “These are different” and carry on.</p>
    </section>
  );
}
