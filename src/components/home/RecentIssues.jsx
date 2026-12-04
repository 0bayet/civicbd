import { Link } from "react-router-dom";
import { Clock, ArrowRight, MapPin, CalendarDays } from "lucide-react";
import usePublicIssues from "@/hooks/usePublicIssues";
import { getCategory } from "@/data/categories";
import { formatDate } from "@/lib/format";
import IssuePhoto from "../issues/IssuePhoto";
import StatusBadge from "../ui/StatusBadge";

function RecentCard({ issue }) {
  const { label } = getCategory(issue.category);
  return (
    <li className="recent-card">
      <IssuePhoto issue={issue} />
      <div className="recent-card__body">
        <p className="recent-card__cat">{label}</p>
        <h3 className="recent-card__title">
          <Link to={`/issues/${issue.id}`}>{issue.title}</Link>
        </h3>
        <p className="recent-card__meta">
          <span>
            <MapPin size={14} aria-hidden="true" />
            {issue.location}
          </span>
          <span>
            <CalendarDays size={14} aria-hidden="true" />
            {formatDate(issue.date)}
          </span>
        </p>
        <div className="recent-card__foot">
          <StatusBadge status={issue.status} />
        </div>
      </div>
    </li>
  );
}

export default function RecentIssues() {
  const { issues, loading } = usePublicIssues();
  const recent = [...issues].sort((a, b) => (b.createdAt ?? b.date).localeCompare(a.createdAt ?? a.date)).slice(0, 3);

  return (
    <section className="panel recent" aria-labelledby="recent-title">
      <div className="panel__head">
        <h2 className="panel__title" id="recent-title">
          <Clock size={22} aria-hidden="true" />
          Recent Reports
        </h2>
        <Link to="/issues" className="link-arrow">
          View All
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {recent.length === 0 && <p className="priority__empty">{loading ? "Loading reports…" : "No reports yet."}</p>}
      <ul className="recent-grid">
        {recent.map((issue) => (
          <RecentCard key={issue.id} issue={issue} />
        ))}
      </ul>
    </section>
  );
}
