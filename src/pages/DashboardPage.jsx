import { Link } from "react-router-dom";
import { FileText, Clock, Wrench, CircleCheck, Plus, Search, UserRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Alert from "@/components/ui/Alert";
import { formatDate } from "@/lib/format";
import useMyReports from "@/hooks/useMyReports";
import { countByStatus } from "@/lib/reportHelpers";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import StatCard from "@/components/ui/StatCard";
import ImpactCard from "@/components/dashboard/ImpactCard";
import DashboardTabs from "@/components/dashboard/DashboardTabs";
import MyReportsTable from "@/components/dashboard/MyReportsTable";
import usePageTitle from "@/hooks/usePageTitle";

export default function DashboardPage() {
  usePageTitle("My dashboard");
  const { user, profile, isAdmin } = useAuth();
  const { reports, loading, error, reload } = useMyReports();
  const stats = countByStatus(reports);

  return (
    <>
      <PageHeader
        eyebrow="Dashboard"
        title="My reports"
        description={`Welcome${profile?.full_name ? `, ${profile.full_name}` : ""}.`}
      >
        <DashboardTabs current="/dashboard" />
      </PageHeader>

      <div className="container page-body dashboard">
        <section className="card card--padded" aria-labelledby="account-title">
          <h2 className="aside-title" id="account-title">
            <UserRound size={20} aria-hidden="true" /> Your account
          </h2>
          <dl className="account-details">
            <div><dt>Name</dt><dd>{profile?.full_name || "Not set"}</dd></div>
            <div><dt>Email</dt><dd>{user?.email}</dd></div>
            <div><dt>Account type</dt><dd>{isAdmin ? "Administrator" : "Resident"}</dd></div>
            {profile?.created_at && <div><dt>Member since</dt><dd>{formatDate(profile.created_at.slice(0, 10))}</dd></div>}
          </dl>
          <Button href="/profile" variant="outline" size="sm">
            Edit profile
          </Button>
        </section>

        <ImpactCard />

        <div className="stat-grid">
          <StatCard label="Reports made" value={loading ? "…" : stats.total} icon={FileText} />
          <StatCard label="Pending review" value={loading ? "…" : stats.pending} icon={Clock} tone="pending" />
          <StatCard label="In progress" value={loading ? "…" : stats.in_progress} icon={Wrench} tone="in_progress" />
          <StatCard label="Resolved" value={loading ? "…" : stats.resolved} icon={CircleCheck} tone="resolved" />
        </div>

        <div className="dashboard__grid">
          <div>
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
                <Button onClick={reload}>Try again</Button>
              </>
            )}
            {!loading && !error && reports.length === 0 && (
              <section className="card card--padded" aria-labelledby="no-reports-title">
                <h2 className="aside-title" id="no-reports-title">
                  No reports yet
                </h2>
                <p className="aside-text">When you submit a report it will appear here.</p>
              </section>
            )}
            {!loading && !error && reports.length > 0 && (
              <>
                <MyReportsTable caption="Recent reports" reports={reports.slice(0, 5)} />
                <p className="aside-text">
                  <Link to="/my-reports">See all my reports</Link>
                </p>
              </>
            )}
          </div>

          <aside className="card card--padded dashboard__aside" aria-labelledby="actions-title">
            <h2 className="aside-title" id="actions-title">
              Quick actions
            </h2>
            <p className="aside-text">Start a new report, or look at the sample reports on the public pages.</p>
            <Button href="/report" icon={Plus} block>
              Report an issue
            </Button>
            <Button href="/issues" variant="secondary" icon={Search} block>
              Explore issues
            </Button>
          </aside>
        </div>
      </div>
    </>
  );
}
