import { useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import useMyReports from "@/hooks/useMyReports";
import { REPORT_STATUSES } from "@/data/statuses";
import PageHeader from "@/components/ui/PageHeader";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import MyReportsTable from "@/components/dashboard/MyReportsTable";
import usePageTitle from "@/hooks/usePageTitle";

export default function MyReportsPage() {
  usePageTitle("My reports");
  const { reports, loading, error, reload } = useMyReports();
  const [params, setParams] = useSearchParams();

  const wanted = params.get("status") ?? "all";
  const status = REPORT_STATUSES.some((item) => item.id === wanted) ? wanted : "all";
  const shown = status === "all" ? reports : reports.filter((report) => report.status === status);

  function changeStatus(next) {
    setParams(next === "all" ? {} : { status: next }, { replace: true });
  }

  return (
    <>
      <PageHeader eyebrow="My reports" title="My reports" description="The reports you have submitted and where they stand." />

      <div className="container page-body dashboard">
        <div className="my-reports__bar">
          <div className="my-reports__filter">
            <label htmlFor="status-filter" className="field__label">
              Status
            </label>
            <select id="status-filter" className="select" value={status} onChange={(event) => changeStatus(event.target.value)}>
              <option value="all">All</option>
              {REPORT_STATUSES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <Button href="/report" icon={Plus}>
            Report an issue
          </Button>
        </div>

        {loading && (
          <p className="aside-text" role="status">
            Loading your reports…
          </p>
        )}

        {!loading && error && (
          <>
            <Alert variant="error" role="alert" title="We could not load your reports">
              Check your connection and try again.
            </Alert>
            <div>
              <Button onClick={reload}>Try again</Button>
            </div>
          </>
        )}

        {!loading && !error && reports.length === 0 && (
          <section className="card card--padded" aria-labelledby="empty-title">
            <h2 className="aside-title" id="empty-title">
              You have not reported anything yet
            </h2>
            <p className="aside-text">When you submit a report it will appear here, and you can follow its status.</p>
            <Button href="/report" icon={Plus}>
              Report an issue
            </Button>
          </section>
        )}

        {!loading && !error && reports.length > 0 && (
          <>
            <p className="aside-text" role="status">
              Showing {shown.length} of {reports.length} {reports.length === 1 ? "report" : "reports"}
            </p>
            <MyReportsTable caption="My reports" reports={shown} />
          </>
        )}
      </div>
    </>
  );
}
