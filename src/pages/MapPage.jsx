import { useState } from "react";
import PageHeader from "@/components/ui/PageHeader";
import LiveMap from "@/components/home/LiveMap";
import { CATEGORIES } from "@/data/categories";
import { STATUSES } from "@/data/statuses";
import IssueRow from "@/components/issues/IssueRow";
import usePublicIssues from "@/hooks/usePublicIssues";
import usePageTitle from "@/hooks/usePageTitle";

export default function MapPage() {
  usePageTitle("Map");
  const { issues: all, loading } = usePublicIssues();
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const filtered = category !== "all" || status !== "all";
  const matching = filtered ? all.filter((issue) => (category === "all" || issue.category === category) && (status === "all" || issue.status === status)) : all;
  const issues = [...matching].sort((a, b) => (b.createdAt ?? b.date).localeCompare(a.createdAt ?? a.date));

  return (
    <>
      <PageHeader
        eyebrow="Map"
        title="Live issue map"
        description="Every report, placed where it was found. Select a pin to open the report."
      />
      <div className="container page-body">
        <div className="map-filters">
          <div className="map-filters__field">
            <span className="field__label" id="map-status-label">Status</span>
            <div className="map-filters__chips" role="group" aria-labelledby="map-status-label">
              {[{ id: "all", label: "All" }, ...STATUSES].map((item) => (
                <button key={item.id} type="button" className={status === item.id ? "is-on" : undefined} aria-pressed={status === item.id} onClick={() => setStatus(item.id)}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="map-filters__field">
            <label className="field__label" htmlFor="map-category">Category</label>
            <select id="map-category" className="select" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="all">All categories</option>
              {CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>{item.shortLabel}</option>
              ))}
            </select>
          </div>
          {filtered && (
            <button type="button" className="btn btn--ghost btn--md" onClick={() => { setCategory("all"); setStatus("all"); }}>
              <span>Reset filters</span>
            </button>
          )}
        </div>
        <div className="panel map-page__map">
          <LiveMap fit="all" className="live-map--tall" category={category} status={status} locate />
        </div>
        <section className="panel map-page__list" aria-labelledby="map-list-title">
          <h2 className="panel__title" id="map-list-title">
            All reports
          </h2>
          {issues.length === 0 && <p className="priority__empty">{loading ? "Loading reports…" : filtered ? "No reports match these filters." : "No reports yet."}</p>}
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
