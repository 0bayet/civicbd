import ExtraPhotos from "@/components/issues/ExtraPhotos";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, MapPin, Calendar, Check } from "lucide-react";
import { fetchMyReport, getPhotoUrl } from "@/lib/reports";
import { formatRef } from "@/lib/reportHelpers";
import { getStatus } from "@/data/statuses";
import { getCategory } from "@/data/categories";
import { formatDate } from "@/lib/format";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import StatusBadge from "@/components/ui/StatusBadge";
import CategoryBadge from "@/components/ui/CategoryBadge";
import ResolutionVerification from "@/components/issues/ResolutionVerification";
import DuplicatePanel from "@/components/issues/DuplicatePanel";
import usePageTitle from "@/hooks/usePageTitle";
import NotFoundPage from "@/pages/NotFoundPage";

export default function MyReportDetailPage() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true, error: false, report: null, history: [], photoUrl: "" });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: false }));
    try {
      const { report, history, error } = await fetchMyReport(id);
      if (error) {
        setState({ loading: false, error: true, report: null, history: [], photoUrl: "" });
        return;
      }
      const photoUrl = report?.image_path ? await getPhotoUrl(report.image_path) : "";
      const afterUrl = report?.after_image_path ? await getPhotoUrl(report.after_image_path) : "";
      setState({ loading: false, error: false, report, history, photoUrl, afterUrl });
    } catch {
      setState({ loading: false, error: true, report: null, history: [], photoUrl: "" });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const { loading, error, report, history, photoUrl, afterUrl } = state;
  usePageTitle(report ? report.title : "My report");

  if (loading) {
    return (
      <div className="container page-body" role="status">
        <p className="aside-text">Loading your report…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container page-body dashboard">
        <Alert variant="error" role="alert" title="We could not load this report">
          Check your connection and try again.
        </Alert>
        <div>
          <Button onClick={load}>Try again</Button>
        </div>
      </div>
    );
  }

  if (!report) return <NotFoundPage />;

  const category = getCategory(report.category);

  return (
    <div className="container page-body">
      <Link to="/my-reports" className="back-link">
        <ArrowLeft size={18} aria-hidden="true" />
        All my reports
      </Link>

      <div className="detail">
        <article className="detail__main">
          <div className="issue-card__meta">
            <StatusBadge status={report.status} />
            <CategoryBadge category={report.category} />
            <span className="detail__ref">{formatRef(report.ref_no)}</span>
          </div>
          <h1 className="detail__title">{report.title}</h1>

          {photoUrl ? (
            <img className="report-photo" src={photoUrl} alt={`Photo submitted with the report: ${report.title}`} />
          ) : (
            <div className="report-photo-fallback">{report.image_path ? "The photo could not be loaded" : "No photo was added"}</div>
          )}
          <ExtraPhotos reportId={report.id} title={report.title} />

          <DuplicatePanel reportId={report.id} mode="owner" onChanged={load} />

          <ResolutionVerification reportId={report.id} title={report.title} status={report.status} before={photoUrl} after={afterUrl} onChanged={load} />

          <h2 className="detail__heading">What was reported</h2>
          <p className="detail__text">{report.description}</p>

          {report.notes && (
            <>
              <h2 className="detail__heading">Additional notes</h2>
              <p className="detail__text">{report.notes}</p>
            </>
          )}

          <dl className="facts">
            <div>
              <dt>
                <MapPin size={16} aria-hidden="true" /> Location
              </dt>
              <dd>
                {report.location_text}
                {report.latitude != null && report.longitude != null ? ` (${report.latitude}, ${report.longitude})` : ""}
              </dd>
            </div>
            <div>
              <dt>
                <Calendar size={16} aria-hidden="true" /> Reported on
              </dt>
              <dd>{formatDate(report.created_at.slice(0, 10))}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>{category.label}</dd>
            </div>
          </dl>
        </article>

        <aside className="detail__side">
          <section className="card card--padded" aria-labelledby="history-title">
            <h2 className="card__title" id="history-title">
              Status history
            </h2>
            {history.length === 0 ? (
              <p className="aside-text">No history is recorded for this report.</p>
            ) : (
              <ol className="timeline">
                {history.map((entry, index) => {
                  const info = getStatus(entry.new_status);
                  return (
                    <li
                      key={entry.id}
                      className="timeline__step is-reached"
                      aria-current={index === history.length - 1 ? "step" : undefined}
                    >
                      <span className="timeline__dot" aria-hidden="true">
                        <Check size={14} />
                      </span>
                      <span>
                        <span className="timeline__label">{index === 0 ? "Reported" : info.label}</span>
                        <span className="timeline__note">{formatDate(entry.created_at.slice(0, 10))}</span>
                        {entry.note && <span className="timeline__note">{entry.note}</span>}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
            <p className="aside-text">
              {report.status === "pending"
                ? "An administrator will review your report soon."
                : report.status === "rejected"
                  ? "This report was not accepted. See the latest note above for the reason."
                  : "An administrator has reviewed this report. You will see each update here."}
            </p>
          </section>

          <Button href="/report" block>
            Report another issue
          </Button>
        </aside>
      </div>
    </div>
  );
}
