import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, CircleCheck, Inbox, Percent, Smile, Star, RotateCcw, Hourglass, Copy } from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { fetchInsights } from "@/lib/adminReports";
import { statusTotals, barHeights, describeActivity } from "@/lib/adminHelpers";
import { getStatus } from "@/data/statuses";
import { formatDate } from "@/lib/format";
import { distributionBars, formatAverage } from "@/lib/resolutionHelpers";
import { formatRef } from "@/lib/reportHelpers";
import AdminHotspots from "./AdminHotspots";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import StatCard from "../ui/StatCard";

const RANGES = [7, 30, 90];

export default function AdminInsights() {
  const [days, setDays] = useState(30);
  const [state, setState] = useState({ loading: true, error: false, data: null });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: false }));
    try {
      const { insights, error } = await fetchInsights(days);
      setState({ loading: false, error: Boolean(error), data: insights });
    } catch {
      setState({ loading: false, error: true, data: null });
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  if (state.error) {
    return (
      <>
        <Alert variant="error" role="alert" title="We could not load the insights">
          Check your connection and try again. If this keeps happening, make sure the Phase 5 SQL was run.
        </Alert>
        <div>
          <Button onClick={load}>Try again</Button>
        </div>
      </>
    );
  }
  if (state.loading || !state.data) {
    return (
      <p className="aside-text" role="status">
        Loading insights…
      </p>
    );
  }

  const { data } = state;
  const totals = statusTotals(data.by_status);
  const daily = data.daily ?? [];
  const heights = barHeights(daily.map((item) => item.count));
  const dailyTotal = daily.reduce((sum, item) => sum + item.count, 0);
  const byCategory = CATEGORIES.map((category) => ({ ...category, count: Number(data.by_category?.[category.id] ?? 0) }));
  const largest = Math.max(...byCategory.map((category) => category.count), 1);
  const avg = data.avg_days_to_resolve;

  return (
    <div className="admin-insights">
      <AdminHotspots />
      <div className="admin-insights__range" role="group" aria-label="Time range">
        {RANGES.map((range) => (
          <button key={range} type="button" className="admin-chip" aria-pressed={range === days} onClick={() => setDays(range)}>
            Last {range} days
          </button>
        ))}
      </div>

      <div className="stat-grid">
        <StatCard label="All reports" value={totals.total} hint={`${totals.open} still open`} icon={Inbox} />
        <StatCard label="Resolved" value={totals.resolved} hint={`${totals.resolvedRate}% of all reports`} icon={CircleCheck} tone="resolved" />
        <StatCard
          label="Average time to resolve"
          value={avg === null || avg === undefined ? "–" : `${avg} d`}
          hint={avg === null || avg === undefined ? "No resolved reports yet" : "From report to resolved"}
          icon={Clock}
          tone="in_progress"
        />
        <StatCard label={`Resolved in ${days} days`} value={data.resolved_last_period ?? 0} icon={Percent} tone="verified" />
      </div>

      <div className="dashboard__grid">
        <section className="card card--padded" aria-labelledby="trend-title">
          <h2 className="aside-title" id="trend-title">
            New reports per day
          </h2>
          <p className="aside-text">
            {dailyTotal} new {dailyTotal === 1 ? "report" : "reports"} in the last {days} days.
          </p>
          <div
            className="admin-trend"
            role="img"
            aria-label={`Bar chart of new reports per day for the last ${days} days. Total ${dailyTotal}.`}
          >
            {daily.map((item, index) => (
              <span
                key={item.day}
                className="admin-trend__bar"
                style={{ height: `${heights[index]}%` }}
                title={`${formatDate(item.day)}: ${item.count}`}
              />
            ))}
          </div>
          <div className="admin-trend__axis" aria-hidden="true">
            <span>{daily[0] ? formatDate(daily[0].day) : ""}</span>
            <span>{daily.at(-1) ? formatDate(daily.at(-1).day) : ""}</span>
          </div>
        </section>

        <section className="card card--padded dashboard__aside" aria-labelledby="insight-category-title">
          <h2 className="aside-title" id="insight-category-title">
            Reports by category
          </h2>
          <ul className="bar-list">
            {byCategory.map((category) => (
              <li key={category.id}>
                <div className="bar-list__label">
                  <span>{category.shortLabel}</span>
                  <span>{category.count}</span>
                </div>
                <div className="bar-list__track" aria-hidden="true">
                  <div className="bar-list__fill" style={{ width: `${(category.count / largest) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>


      {data.satisfaction && (
        <>
          <h2 className="aside-title admin-insights__heading">Citizen satisfaction</h2>
          <div className="stat-grid">
            <StatCard
              label="Satisfaction rate"
              value={data.satisfaction.rate === null || data.satisfaction.rate === undefined ? "–" : `${data.satisfaction.rate}%`}
              hint={data.satisfaction.total ? `${data.satisfaction.satisfied} of ${data.satisfaction.total} ratings were 4 or 5 stars` : "No ratings yet"}
              icon={Smile}
              tone="resolved"
            />
            <StatCard
              label="Average rating"
              value={data.satisfaction.total ? `${formatAverage(data.satisfaction.average)} / 5` : "–"}
              hint={`${data.satisfaction.total} ${data.satisfaction.total === 1 ? "rating" : "ratings"}`}
              icon={Star}
              tone="in_progress"
            />
            <StatCard
              label="Waiting for the reporter"
              value={data.pending_verification?.count ?? 0}
              hint={
                data.pending_verification?.count
                  ? `Oldest: ${data.pending_verification.oldest_days ?? 0} days. ${data.pending_verification.confirmed ?? 0} confirmed`
                  : `${data.pending_verification?.confirmed ?? 0} resolved reports confirmed`
              }
              icon={Hourglass}
              tone="verified"
            />
            <StatCard
              label="Reopened reports"
              value={data.reopened?.total ?? 0}
              hint={`${data.reopened?.open_now ?? 0} still open`}
              icon={RotateCcw}
              tone="pending"
            />
            <StatCard label="Duplicate matches to review" value={data.duplicates_open ?? 0} icon={Copy} tone="verified" />
          </div>

          <div className="dashboard__grid">
            <section className="card card--padded" aria-labelledby="stars-title">
              <h3 className="aside-title" id="stars-title">
                Star ratings
              </h3>
              {data.satisfaction.total === 0 ? (
                <p className="aside-text">Ratings appear here once citizens rate a resolved report.</p>
              ) : (
                <ul className="rating-bars" aria-label="Star rating distribution">
                  {distributionBars(data.satisfaction.distribution).map((bar) => (
                    <li key={bar.stars}>
                      <span>{bar.stars} star</span>
                      <span className="rating-bars__track">
                        <span style={{ width: `${bar.percent}%` }} />
                      </span>
                      <span>{bar.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card card--padded dashboard__aside" aria-labelledby="low-title">
              <h3 className="aside-title" id="low-title">
                Low-rated reports
              </h3>
              {(data.low_rated ?? []).length === 0 ? (
                <p className="aside-text">No report has an average below 3 stars.</p>
              ) : (
                <ul className="activity">
                  {data.low_rated.map((item) => (
                    <li key={item.report_id} className="activity__item">
                      <span className="pill pill--warn">{formatAverage(item.average)} ★</span>
                      <span className="activity__text">
                        <Link to={`/admin/reports/${item.report_id}`} className="link-arrow">
                          {formatRef(item.ref_no)} · {item.title}
                        </Link>
                        <span className="activity__title">
                          {item.ratings} {item.ratings === 1 ? "rating" : "ratings"}
                          {item.latest_comment ? ` · “${item.latest_comment}”` : ""}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="dashboard__grid">
            <section className="card card--padded" aria-labelledby="reopened-title">
              <h3 className="aside-title" id="reopened-title">
                Reopened reports
              </h3>
              {(data.reopened?.items ?? []).length === 0 ? (
                <p className="aside-text">No report has been reopened.</p>
              ) : (
                <ul className="activity">
                  {data.reopened.items.map((item) => (
                    <li key={item.report_id} className="activity__item">
                      <span className={`badge badge--${item.status}`}>{getStatus(item.status).label}</span>
                      <span className="activity__text">
                        <Link to={`/admin/reports/${item.report_id}`} className="link-arrow">
                          {formatRef(item.ref_no)} · {item.title}
                        </Link>
                        <span className="activity__title">
                          Reopened {item.reopen_count}×{item.reason ? ` · “${item.reason}”` : ""}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card card--padded dashboard__aside" aria-labelledby="pending-ver-title">
              <h3 className="aside-title" id="pending-ver-title">
                Pending verification
              </h3>
              {(data.pending_verification?.items ?? []).length === 0 ? (
                <p className="aside-text">Every resolved report has been confirmed by its reporter.</p>
              ) : (
                <ul className="activity">
                  {data.pending_verification.items.map((item) => (
                    <li key={item.report_id} className="activity__item">
                      <span className="activity__text">
                        <Link to={`/admin/reports/${item.report_id}`} className="link-arrow">
                          {formatRef(item.ref_no)} · {item.title}
                        </Link>
                        <span className="activity__title">Resolved {formatDate(String(item.resolved_at).slice(0, 10))}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="card card--padded" aria-labelledby="district-title">
            <h3 className="aside-title" id="district-title">
              Unresolved issues by district
            </h3>
            {(data.unresolved_by_district ?? []).length === 0 ? (
              <p className="aside-text">No unresolved reports.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <caption className="visually-hidden">Unresolved reports per district</caption>
                  <thead>
                    <tr>
                      <th scope="col">District</th>
                      <th scope="col">Division</th>
                      <th scope="col">Unresolved</th>
                      <th scope="col">Resolved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.unresolved_by_district.map((row) => (
                      <tr key={row.id}>
                        <td>{row.name}</td>
                        <td>{row.division ? row.division.charAt(0).toUpperCase() + row.division.slice(1) : "–"}</td>
                        <td>{row.unresolved}</td>
                        <td>{row.resolved}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <section className="card card--padded" aria-labelledby="activity-title">
        <h2 className="aside-title" id="activity-title">
          Recent report activity
        </h2>
        {(data.recent_activity ?? []).length === 0 ? (
          <p className="aside-text">No activity yet.</p>
        ) : (
          <ul className="activity">
            {data.recent_activity.map((entry, index) => {
              const info = getStatus(entry.new_status);
              return (
                <li key={`${entry.report_id}-${entry.at}-${index}`} className="activity__item">
                  <span className={`badge badge--${entry.new_status}`}>{info.label}</span>
                  <span className="activity__text">
                    <Link to={`/admin/reports/${entry.report_id}`} className="link-arrow">
                      {describeActivity(entry)}
                    </Link>
                    <span className="activity__title">{entry.title}</span>
                    {entry.note && <span className="timeline__note">Note: {entry.note}</span>}
                  </span>
                  <time className="activity__time" dateTime={entry.at}>
                    {formatDate(entry.at.slice(0, 10))}
                  </time>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
