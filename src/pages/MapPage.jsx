import PageHeader from "@/components/ui/PageHeader";
import LiveMap from "@/components/home/LiveMap";
import IssueRow from "@/components/issues/IssueRow";
import usePublicIssues from "@/hooks/usePublicIssues";
import usePageTitle from "@/hooks/usePageTitle";

export default function MapPage() {
  usePageTitle("Map");
  const { issues: all, loading } = usePublicIssues();
  const issues = [...all].sort((a, b) => (b.createdAt ?? b.date).localeCompare(a.createdAt ?? a.date));

  return (
    <>
      <PageHeader
        eyebrow="Map"
        title="Live issue map"
        description="Every report, placed where it was found. Select a pin to open the report."
      />
      <div className="container page-body">
        <div className="panel map-page__map">
          <LiveMap fit="all" className="live-map--tall" />
        </div>
        <section className="panel map-page__list" aria-labelledby="map-list-title">
          <h2 className="panel__title" id="map-list-title">
            All reports
          </h2>
          {issues.length === 0 && <p className="priority__empty">{loading ? "Loading reports…" : "No reports yet."}</p>}
          <ul className="recent__list">
            {issues.map((issue) => (
              <IssueRow key={issue.id} issue={issue} />
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
