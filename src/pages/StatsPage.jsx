import { Link } from "react-router-dom";
import { CircleCheck, ClipboardList, Hourglass, Timer, Star, Wrench } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import usePublicIssues from "@/hooks/usePublicIssues";
import usePageTitle from "@/hooks/usePageTitle";
import MonthlyBoard from "@/components/stats/MonthlyBoard";
import { CATEGORIES } from "@/data/categories";
import { computeStats } from "@/lib/statsHelpers";

function Bar({ value, max, tone = "primary" }) {
  const width = max > 0 ? Math.max(value > 0 ? 3 : 0, Math.round((value / max) * 100)) : 0;
  return (
    <span className="bar" aria-hidden="true">
      <span className={`bar__fill bar__fill--${tone}`} style={{ width: `${width}%` }} />
    </span>
  );
}

export default function StatsPage() {
  usePageTitle("Statistics");
  const { issues, loading, error, source, reload } = usePublicIssues();
  const stats = computeStats(issues, CATEGORIES);
  const maxCategory = Math.max(...stats.byCategory.map((item) => item.total), 1);
  const maxDistrict = Math.max(...stats.topDistricts.map((item) => item.total), 1);

  return (
    <>
      <PageHeader
        eyebrow="Statistics"
        title="CivicBD in numbers"
        description="How many problems have been reported, how many are fixed and how fast. Duplicates and rejected reports are not counted."
      />
      <div className="container page-body stats-page">
        {source === "sample" && (
          <Alert variant="info" title="Showing sample data">
            The database is not connected, so these numbers come from the built-in demo reports.
          </Alert>
        )}
        {error && (
          <Alert variant="error" role="alert" title="The numbers could not be loaded">
            <Button size="sm" onClick={reload}>Try again</Button>
          </Alert>
        )}
        {loading ? (
          <p className="aside-text" role="status">Loading statistics…</p>
        ) : (
          <>
            <div className="stat-grid">
              <StatCard label="Reports counted" value={stats.total} icon={ClipboardList} hint={`${stats.recent} new in the last 30 days`} />
              <StatCard label="Resolved" value={stats.resolved} icon={CircleCheck} tone="success" hint={`${stats.rate}% of all reports`} />
              <StatCard label="Work in progress" value={stats.inProgress} icon={Wrench} hint={`${stats.verified} verified, ${stats.pending} pending`} />
              <StatCard
                label="Average time to resolve"
                value={stats.avgDays === null ? "Not enough data" : `${stats.avgDays} days`}
                icon={Timer}
                hint={`${stats.recentlyResolved} resolved in the last 30 days`}
              />
              <StatCard
                label="Citizen rating"
                value={stats.avgRating === null ? "No ratings yet" : `${stats.avgRating} / 5`}
                icon={Star}
                hint={stats.ratingCount ? `${stats.ratingCount} ratings` : "Ratings appear after reports are resolved"}
              />
              <StatCard label="Still open" value={stats.total - stats.resolved} icon={Hourglass} hint="Pending, verified or in progress" />
            </div>

            <section className="panel" aria-labelledby="stats-div">
              <h2 className="panel__title" id="stats-div">Division ranking</h2>
              <p className="aside-text">Ranked by number of reports. The share shows how many were resolved.</p>
              <ol className="rank-list">
                {stats.byDivision.map((item, index) => (
                  <li key={item.id}>
                    <span className="rank-list__pos">{index + 1}</span>
                    <Link to={`/issues?q=${encodeURIComponent(item.name)}`} className="rank-list__name">{item.name}</Link>
                    <Bar value={item.resolved} max={Math.max(item.total, 1)} tone="success" />
                    <span className="rank-list__num">{item.resolved}/{item.total} resolved ({item.rate}%)</span>
                  </li>
                ))}
              </ol>
            </section>

            <MonthlyBoard />

            <div className="stats-two">
              <section className="panel" aria-labelledby="stats-cat">
                <h2 className="panel__title" id="stats-cat">Reports by category</h2>
                <ul className="bar-list">
                  {stats.byCategory.map((item) => (
                    <li key={item.id}>
                      <span className="bar-list__label">{item.label}</span>
                      <Bar value={item.total} max={maxCategory} />
                      <span className="bar-list__num">{item.total}</span>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="panel" aria-labelledby="stats-dist">
                <h2 className="panel__title" id="stats-dist">Busiest districts</h2>
                {stats.topDistricts.length === 0 ? (
                  <p className="aside-text">No district data yet.</p>
                ) : (
                  <ul className="bar-list">
                    {stats.topDistricts.map((item) => (
                      <li key={item.id}>
                        <span className="bar-list__label" translate="no">{item.name}</span>
                        <Bar value={item.total} max={maxDistrict} tone="info" />
                        <span className="bar-list__num">{item.total}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
            <div className="form-actions">
              <Button href="/map" variant="secondary">See them on the map</Button>
              <Button href="/report">Report an issue</Button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
