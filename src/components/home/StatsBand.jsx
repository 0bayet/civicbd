import { useId } from "react";
import { FileText, Check, Clock, Users, ArrowUp } from "lucide-react";
import { getDemoStats } from "@/data/demoIssues";
import { getTrends } from "@/lib/trends";
import usePublicIssues from "@/hooks/usePublicIssues";

function smoothPath(values, width, height, pad = 3) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const pts = values.map((value, i) => [
    (i / (values.length - 1)) * width,
    height - pad - ((value - min) / span) * (height - pad * 2),
  ]);
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

function Sparkline({ values, color }) {
  const id = useId();
  const width = 112;
  const height = 46;
  const line = smoothPath(values, width, height);
  return (
    <svg className="stat__spark" viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${width} ${height} L0 ${height} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function StatsBand() {
  const { issues, loading } = usePublicIssues();
  const stats = getDemoStats(issues);
  const trends = getTrends(issues);

  const items = [
    { key: "total", label: "Total Reports", value: stats.total, icon: FileText, tone: "green", color: "#16a34a", trend: trends.total },
    { key: "resolved", label: "Resolved Issues", value: stats.resolved, icon: Check, tone: "blue", color: "#2f63f0", trend: trends.resolved },
    { key: "progress", label: "In Progress", value: stats.inProgress, icon: Clock, tone: "orange", color: "#f5820d", trend: trends.inProgress },
    { key: "supporters", label: "Supporters", value: stats.supporters, icon: Users, tone: "purple", color: "#8a5cf0", trend: trends.supporters },
  ];

  return (
    <section className="stats" aria-label="Report numbers">
      <div className="container">
        <ul className="stats__grid">
          {items.map(({ key, label, value, icon: Icon, tone, color, trend }) => (
            <li key={key} className="stat">
              <span className={`stat__icon stat__icon--${tone}`}>
                <span className="stat__glyph">
                  <Icon size={20} strokeWidth={2.4} aria-hidden="true" />
                </span>
              </span>
              <div className="stat__body">
                <p className="stat__label">{label}</p>
                <p className="stat__row">
                  <span className="stat__value">{loading ? "–" : value.toLocaleString("en-US")}</span>
                  {trend.recent > 0 && (
                    <span className="stat__trend" title="Added in the most recent 7 days of sample data">
                      <ArrowUp size={13} strokeWidth={2.6} aria-hidden="true" />
                      {trend.recent.toLocaleString("en-US")}
                      <span className="visually-hidden"> added in the last 7 days of data</span>
                    </span>
                  )}
                </p>
              </div>
              <Sparkline values={trend.series} color={color} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
