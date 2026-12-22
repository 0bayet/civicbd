import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { communityPath, divisionIdFromName } from "@/lib/communityHelpers";
import { ArrowLeft, MapPin, Calendar, ThumbsUp, Check } from "lucide-react";
import { loadPublicIssue } from "@/lib/publicIssues";
import { lookupReport } from "@/lib/trackReport";
import usePublicIssues from "@/hooks/usePublicIssues";
import { getCategory } from "@/data/categories";
import { formatDate } from "@/lib/format";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import { reopenedLabel } from "@/lib/resolutionHelpers";
import StatusBadge from "@/components/ui/StatusBadge";
import CategoryBadge from "@/components/ui/CategoryBadge";
import IssuePhoto from "@/components/issues/IssuePhoto";
import ShareButton from "@/components/issues/ShareButton";
import { daysBetween } from "@/lib/statsHelpers";
import ExtraPhotos from "@/components/issues/ExtraPhotos";
import IssueActions from "@/components/issues/IssueActions";
import ResolutionVerification from "@/components/issues/ResolutionVerification";
import IssueComments from "@/components/issues/IssueComments";
import RelatedIssues from "@/components/issues/RelatedIssues";
import usePageTitle from "@/hooks/usePageTitle";
import NotFoundPage from "@/pages/NotFoundPage";

const TIMELINE = [
  { id: "pending", label: "Reported", note: "Waiting for review" },
  { id: "verified", label: "Verified", note: "Confirmed by residents" },
  { id: "in_progress", label: "In progress", note: "Work has started" },
  { id: "resolved", label: "Resolved", note: "Marked as fixed" },
];

export default function IssueDetailPage() {
  const { id } = useParams();
  const { issues, loading } = usePublicIssues();
  const cached = issues.find((item) => item.id === id);
  const original = cached?.duplicateOf ? issues.find((item) => item.id === cached.duplicateOf) : null;

  const [single, setSingle] = useState({ id: null, issue: null });
  useEffect(() => {
    if (cached) return undefined;
    let active = true;
    loadPublicIssue(id)
      .then((found) => active && setSingle({ id, issue: found }))
      .catch(() => active && setSingle({ id, issue: null }));
    return () => {
      active = false;
    };
  }, [id, cached]);
  const issue = cached ?? (single.id === id ? single.issue : null);
  const checking = !issue && (loading || single.id !== id);

  const [dates, setDates] = useState({});
  useEffect(() => {
    setDates({});
    if (!issue || issue.source !== "db") return undefined;
    let active = true;
    lookupReport(String(issue.refNo))
      .then((record) => active && record && setDates(record.steps ?? {}))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [issue?.id]);

  usePageTitle(issue ? issue.title : checking ? "Loading report" : "Page not found");
  if (checking) {
    return (
      <div className="container page-body">
        <p className="priority__empty" role="status">
          Loading report…
        </p>
      </div>
    );
  }
  if (!issue) return <NotFoundPage />;

  const category = getCategory(issue.category);
  const reachedIndex = TIMELINE.findIndex((step) => step.id === issue.status);

  return (
    <div className="container page-body">
      <Link to="/issues" className="back-link">
        <ArrowLeft size={18} aria-hidden="true" />
        All reports
      </Link>

      <div className="detail">
        <article className="detail__main">
          <div className="issue-card__meta">
            <StatusBadge status={issue.status} />
            <CategoryBadge category={issue.category} />
            <span className="detail__ref">{issue.ref ?? issue.id}</span>
            {issue.reopenCount > 0 && <span className="pill pill--warn">{reopenedLabel(issue.reopenCount)}</span>}
          </div>
          {issue.duplicateOf && (
            <Alert variant="info" title="This report is a duplicate">
              It was linked to an earlier report about the same problem.{" "}
              <Link to={`/issues/${issue.duplicateOf}`} className="link-arrow">
                {original ? `See ${original.ref ?? "the original"}` : "See the original report"}
              </Link>
            </Alert>
          )}
          <h1 className="detail__title">{issue.title}</h1>

          {issue.status === "resolved" && daysBetween(issue.createdAt, issue.resolvedAt) !== null && (
            <Alert variant="success" title={`Fixed in ${Math.max(1, Math.round(daysBetween(issue.createdAt, issue.resolvedAt)))} days`}>
              Reported on {formatDate(issue.date)} and resolved on {formatDate(String(issue.resolvedAt).slice(0, 10))}.
            </Alert>
          )}

          <IssuePhoto issue={issue} tall />
          {issue.source === "db" && <ExtraPhotos reportId={issue.id} title={issue.title} />}

          <h2 className="detail__heading">What was reported</h2>
          <p className="detail__text">{issue.description}</p>

          <dl className="facts">
            <div>
              <dt>
                <MapPin size={16} aria-hidden="true" /> Location
              </dt>
              <dd>{issue.location}</dd>
            </div>
            <div>
              <dt>
                <Calendar size={16} aria-hidden="true" /> Reported on
              </dt>
              <dd>{formatDate(issue.date)}</dd>
            </div>
            <div>
              <dt>
                <ThumbsUp size={16} aria-hidden="true" /> Supporters
              </dt>
              <dd>{issue.supporters}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>{category.label}</dd>
            </div>
          </dl>
        </article>

        <aside className="detail__side">
          <section className="card card--padded" aria-labelledby="progress-title">
            <h2 className="card__title" id="progress-title">
              Progress
            </h2>
            <ol className="timeline">
              {TIMELINE.map((step, index) => {
                const reached = index <= reachedIndex;
                return (
                  <li
                    key={step.id}
                    className={reached ? "timeline__step is-reached" : "timeline__step"}
                    aria-current={index === reachedIndex ? "step" : undefined}
                  >
                    <span className="timeline__dot" aria-hidden="true">
                      {reached && <Check size={14} />}
                    </span>
                    <span>
                      <span className="timeline__label">{step.label}</span>
                      <span className="timeline__note">
                        {step.note}
                        {dates[step.id] ? ` · ${formatDate(dates[step.id])}` : ""}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          {issue.source === "db" && (
            <ResolutionVerification reportId={issue.id} title={issue.title} status={issue.status} before={issue.photo} after={issue.afterPhoto} />
          )}

          <IssueActions issue={issue} />

          <ShareButton issue={issue} />

          <Button href={communityPath({ division: divisionIdFromName(issue.division), category: issue.category })} variant="secondary" block>
            Discuss in the community
          </Button>

          <Button href="/report" block>
            Report a similar issue
          </Button>
        </aside>
      </div>

      {issue.source === "db" && <IssueComments issue={issue} />}

      <RelatedIssues current={issue} />
    </div>
  );
}
