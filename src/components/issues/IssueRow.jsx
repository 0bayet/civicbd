import { Link } from "react-router-dom";
import { MapPin, CalendarDays } from "lucide-react";
import { getCategory } from "@/data/categories";
import { formatDate } from "@/lib/format";
import StatusBadge from "../ui/StatusBadge";

const SAMPLE_PHOTOS = {
  roads: "/images/thumb-pothole.jpg",
  waste: "/images/thumb-garbage.jpg",
  streetlight: "/images/thumb-streetlight.jpg",
};

export default function IssueRow({ issue }) {
  const { icon: Icon, label } = getCategory(issue.category);
  const photo = issue.source === "db" ? issue.photo : issue.photo || SAMPLE_PHOTOS[issue.category];

  return (
    <li className="issue-row">
      {photo ? (
        <img className="issue-row__photo" src={photo} alt="" width={124} height={46} loading="lazy" />
      ) : (
        <span className={`issue-row__photo issue-row__photo--icon tone-${issue.category}`} role="img" aria-label={label}>
          <Icon size={24} aria-hidden="true" />
        </span>
      )}
      <div className="issue-row__main">
        <h3 className="issue-row__title">
          <Link to={`/issues/${issue.id}`}>{issue.title}</Link>
        </h3>
        <p className="issue-row__meta">
          <span>
            <MapPin size={14} aria-hidden="true" />
            {issue.location}
          </span>
          <span>
            <CalendarDays size={14} aria-hidden="true" />
            {formatDate(issue.date)}
          </span>
        </p>
      </div>
      <StatusBadge status={issue.status} />
    </li>
  );
}
