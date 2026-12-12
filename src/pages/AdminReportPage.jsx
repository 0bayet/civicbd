import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, MapPin, Calendar, User, Check } from "lucide-react";
import { fetchAdminReport, getAdminPhotoUrl } from "@/lib/adminReports";
import { formatRef } from "@/lib/reportHelpers";
import { getStatus } from "@/data/statuses";
import { getCategory } from "@/data/categories";
import { formatDate } from "@/lib/format";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import StatusBadge from "@/components/ui/StatusBadge";
import CategoryBadge from "@/components/ui/CategoryBadge";
import StatusPanel from "@/components/admin/StatusPanel";
import AdminNotes from "@/components/admin/AdminNotes";
import ReportManagePanel from "@/components/admin/ReportManagePanel";
import DuplicatePanel from "@/components/issues/DuplicatePanel";
import usePageTitle from "@/hooks/usePageTitle";
import NotFoundPage from "@/pages/NotFoundPage";

const EMPTY = { loading: true, error: false, report: null, history: [], notes: [], photo: "", afterPhoto: "" };

export default function AdminReportPage() {
  const { id } = useParams();
  const [state, setState] = useState(EMPTY);

  const load = useCallback(
    async ({ quiet = false } = {}) => {
      if (!quiet) setState((current) => ({ ...current, loading: true, error: false }));
      try {
        const { report, history, notes, error } = await fetchAdminReport(id);
        if (error || (report && !history)) {
          setState({ ...EMPTY, loading: false, error: true });
          return;
        }
        const [photo, afterPhoto] = report
          ? await Promise.all([getAdminPhotoUrl(report.image_path), getAdminPhotoUrl(report.after_image_path)])
          : ["", ""];
        setState({ loading: false, error: false, report, history: history ?? [], notes: notes ?? [], photo, afterPhoto });
      } catch {
        setState({ ...EMPTY, loading: false, error: true });
      }
    },
    [id]
  );

  useEffect(() => {
    load();
  }, [load]);

  const { loading, error, report, history, notes, photo, afterPhoto } = state;
  usePageTitle(report ? `Review ${formatRef(report.ref_no)}` : "Review report");

  if (loading) {
    return (
      <div className="container page-body" role="status">
        <p className="aside-text">Loading report…</p>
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
          <Button onClick={() => load()}>Try again</Button>
        </div>
      </div>
    );
  }
  if (!report) return <NotFoundPage />;

  const category = getCategory(report.category);
  const refresh = () => load({ quiet: true });

  return (
    <div className="container page-body">
      <Link to="/admin" className="back-link">
        <ArrowLeft size={18} aria-hidden="true" />
        Back to admin dashboard
      </Link>

      <div className="detail">
        <article className="detail__main">
          <div className="issue-card__meta">
            <StatusBadge status={report.status} />
            <CategoryBadge category={report.category} />
            <span className="detail__ref">{formatRef(report.ref_no)}</span>
            {report.reopen_count > 0 && <span className="pill pill--warn">Reopened {report.reopen_count}×</span>}
            {report.verification === "awaiting" && report.status === "resolved" && <span className="pill">Awaiting reporter</span>}
          </div>
          <h1 className="detail__title">{report.title}</h1>

          {report.status === "rejected" && (
            <Alert variant="warning" title="This report is rejected">
              It is hidden from the public lists and map. You can move it back to pending if it was a mistake.
            </Alert>
          )}

          {photo ? (
            <img className="report-photo" src={photo} alt={`Photo submitted with the report: ${report.title}`} />
          ) : (
            <div className="report-photo-fallback">{report.image_path ? "The photo could not be loaded" : "No photo was added"}</div>
          )}

          {afterPhoto && (
            <>
              <h2 className="detail__heading">Resolution photo</h2>
              <img className="report-photo" src={afterPhoto} alt={`Resolution photo for the report: ${report.title}`} />
            </>
          )}

          <h2 className="detail__heading">What was reported</h2>
          <p className="detail__text">{report.description}</p>

          {report.notes && (
            <>
              <h2 className="detail__heading">Notes from the reporter</h2>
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
                <User size={16} aria-hidden="true" /> Reported by
              </dt>
              <dd>
                {report.reporter}
                {report.user_id && (
                  <>
                    {" "}
                    <Link className="link-arrow" to={`/admin?user=${report.user_id}&status=all`}>
                      All reports by this user
                    </Link>
                  </>
                )}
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

          <section aria-labelledby="admin-history-title">
            <h2 className="detail__heading" id="admin-history-title">
              Status history
            </h2>
            {history.length === 0 ? (
              <p className="aside-text">No history is recorded for this report.</p>
            ) : (
              <ol className="timeline">
                {history.map((entry, index) => (
                  <li key={entry.id} className="timeline__step is-reached" aria-current={index === history.length - 1 ? "step" : undefined}>
                    <span className="timeline__dot" aria-hidden="true">
                      <Check size={14} />
                    </span>
                    <span>
                      <span className="timeline__label">{index === 0 ? "Reported" : getStatus(entry.new_status).label}</span>
                      <span className="timeline__note">
                        {formatDate(entry.created_at.slice(0, 10))}
                        {entry.by && index > 0 ? ` · ${entry.by}` : ""}
                      </span>
                      {entry.note && <span className="timeline__note">{entry.note}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </article>

        <aside className="detail__side">
          <StatusPanel key={`${report.id}-${report.status}`} report={report} onChanged={refresh} />
          <DuplicatePanel key={`dup-${report.id}`} reportId={report.id} mode="admin" onChanged={refresh} />
          <AdminNotes reportId={report.id} notes={notes} onAdded={refresh} />
          <ReportManagePanel key={report.id} report={report} onChanged={refresh} />
        </aside>
      </div>
    </div>
  );
}
