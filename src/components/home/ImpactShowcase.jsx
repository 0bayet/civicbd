import { useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Timer, ThumbsUp, ArrowRight, CircleCheck } from "lucide-react";
import { IMPACT_STORIES } from "@/data/impactStories";
import usePublicIssues from "@/hooks/usePublicIssues";
import { getCategory } from "@/data/categories";
import { formatDate } from "@/lib/format";
import BeforeAfter from "./BeforeAfter";

function spanLabel(from, to) {
  const days = Math.round((new Date(to) - new Date(from)) / 86_400_000);
  if (days < 1) return "Same day";
  return `${days} ${days === 1 ? "day" : "days"}`;
}

function realStories(issues) {
  return issues
    .filter((issue) => issue.source === "db" && issue.status === "resolved" && issue.photo && issue.afterPhoto)
    .slice(0, 4)
    .map((issue) => ({
      id: issue.id,
      title: issue.title,
      category: issue.category,
      location: issue.location,
      resolvedIn: spanLabel(issue.createdAt, issue.updatedAt),
      resolvedOn: String(issue.updatedAt).slice(0, 10),
      supporters: issue.supporters,
      issueId: issue.id,
      before: issue.photo,
      after: issue.afterPhoto,
      summary: issue.description.length > 140 ? `${issue.description.slice(0, 137)}…` : issue.description,
    }));
}

export default function ImpactShowcase() {
  const { issues } = usePublicIssues();
  const real = realStories(issues);
  const stories = real.length > 0 ? real : IMPACT_STORIES;
  const isSample = real.length === 0;
  const [activeId, setActiveId] = useState(null);
  const story = stories.find((item) => item.id === activeId) ?? stories[0];
  const { label: categoryLabel } = getCategory(story.category);

  return (
    <section className="section impact" aria-labelledby="impact-title">
      <div className="container">
        <div className="section__head">
          <div>
            <h2 id="impact-title">Reported. Fixed. See the difference.</h2>
            <p>Real change starts with one report. Slide to compare how resolved issues looked before and after.</p>
          </div>
        </div>

        <div className="impact__card card">
          <BeforeAfter key={story.id} before={story.before} after={story.after} label={story.title} />

          <div className="impact__info">
            <div className="impact__tabs" role="tablist" aria-label="Resolved issues">
              {stories.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`impact-tab-${item.id}`}
                  aria-selected={item.id === story.id}
                  aria-controls="impact-panel"
                  tabIndex={item.id === story.id ? 0 : -1}
                  className={item.id === story.id ? "is-on" : undefined}
                  onClick={() => setActiveId(item.id)}
                >
                  {stories.length > 1 && stories.filter((other) => other.category === item.category).length > 1
                    ? item.location
                    : getCategory(item.category).shortLabel}
                </button>
              ))}
            </div>

            <div id="impact-panel" role="tabpanel" aria-labelledby={`impact-tab-${story.id}`} className="impact__detail">
              <span className="impact__resolved">
                <CircleCheck size={16} aria-hidden="true" />
                Resolved &middot; {categoryLabel}
              </span>
              <h3>{story.title}</h3>
              <p className="impact__summary">{story.summary}</p>
              <ul className="impact__facts">
                <li>
                  <MapPin size={17} aria-hidden="true" />
                  <span>
                    <small>Location</small>
                    {story.location}
                  </span>
                </li>
                <li>
                  <Timer size={17} aria-hidden="true" />
                  <span>
                    <small>Resolved in</small>
                    {story.resolvedIn}
                  </span>
                </li>
                <li>
                  <ThumbsUp size={17} aria-hidden="true" />
                  <span>
                    <small>Community backing</small>
                    {story.supporters} upvotes
                  </span>
                </li>
              </ul>
              <p className="impact__date">Closed on {formatDate(story.resolvedOn)}</p>
              {story.issueId && (
                <Link to={`/issues/${story.issueId}`} className="link-arrow">
                  View the original report
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>
        {isSample && (
          <p className="impact__sample">
            Sample stories with stand-in photos. Resolved reports that have a before and an after photo appear here automatically.
          </p>
        )}
      </div>
    </section>
  );
}
