import LiveMapCard from "./LiveMapCard";
import PriorityIssues from "./PriorityIssues";
import RecentIssues from "./RecentIssues";

export default function HomeDashboard() {
  return (
    <section className="dashboard-grid-section" aria-label="Live overview">
      <div className="container dash-grid">
        <LiveMapCard />
        <PriorityIssues />
        <div className="dash-grid__wide">
          <RecentIssues />
        </div>
      </div>
    </section>
  );
}
