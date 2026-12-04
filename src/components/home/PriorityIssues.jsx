import { Link } from "react-router-dom";
import { Flame, ArrowRight, ThumbsUp, MapPin } from "lucide-react";
import usePublicIssues from "@/hooks/usePublicIssues";
import StatusBadge from "../ui/StatusBadge";

const SHOWN = 4;

export default function PriorityIssues() {
  const { issues, loading } = usePublicIssues();
  const top = issues
    .filter((issue) => issue.status !== "resolved")
    .sort((a, b) => b.supporters - a.supporters || b.date.localeCompare(a.date))
    .slice(0, SHOWN);

  return (
    <section className="panel priority" aria-labelledby="priority-title">
      <div className="panel__head">
        <h2 className="panel__title" id="priority-title">
          <Flame size={22} strokeWidth={2.2} aria-hidden="true" />
          High Priority Issues
        </h2>
      </div>
      {top.length === 0 && (
        <p className="priority__empty">{loading ? "Loading reports…" : "No open reports yet. Be the first to report an issue."}</p>
      )}
      <ol className="priority__list">
        {top.map((issue, index) => (
          <li key={issue.id} className="priority__item">
            <span className="priority__rank" aria-hidden="true">
              {index + 1}
            </span>
            <div className="priority__main">
              <h3 className="priority__title">
                <Link to={`/issues/${issue.id}`}>{issue.title}</Link>
              </h3>
              <p className="priority__meta">
                <MapPin size={13} aria-hidden="true" />
                <span>{issue.location}</span>
              </p>
            </div>
            <div className="priority__side">
              <span className="priority__votes" title="Community upvotes">
                <ThumbsUp size={13} aria-hidden="true" />
                {issue.supporters}
                <span className="visually-hidden"> upvotes</span>
              </span>
              <StatusBadge status={issue.status} />
            </div>
          </li>
        ))}
      </ol>
      <Link to="/issues" className="link-arrow priority__more">
        See most upvoted issues
        <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}
