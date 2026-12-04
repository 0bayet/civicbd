import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Inbox, ShieldCheck, Wrench, CircleCheck, CircleX } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { fetchStatusCounts } from "@/lib/adminReports";
import Alert from "@/components/ui/Alert";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import DashboardTabs from "@/components/dashboard/DashboardTabs";
import AdminQueue from "@/components/admin/AdminQueue";
import AdminInsights from "@/components/admin/AdminInsights";
import AdminUsers from "@/components/admin/AdminUsers";
import AdminAudit from "@/components/admin/AdminAudit";
import AdminComments from "@/components/admin/AdminComments";
import usePageTitle from "@/hooks/usePageTitle";

export default function AdminPage() {
  usePageTitle("Admin dashboard");
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const location = useLocation();
  const requested = params.get("tab");
  const tab = ["insights", "users", "comments", "audit"].includes(requested) ? requested : "queue";
  const deleted = location.state?.deleted ?? null;
  const filesLeft = Boolean(location.state?.filesLeft);
  const [counts, setCounts] = useState(null);
  const [countsError, setCountsError] = useState(false);

  const loadCounts = useCallback(async () => {
    try {
      const { counts: next, error } = await fetchStatusCounts();
      setCounts(next);
      setCountsError(Boolean(error));
    } catch {
      setCountsError(true);
    }
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured) loadCounts();
  }, [loadCounts]);

  const value = (status) => (counts ? counts[status] : "–");

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Admin dashboard"
        description={`Signed in as administrator${profile?.full_name ? ` ${profile.full_name}` : ""}.`}
      >
        <DashboardTabs current="/admin" />
      </PageHeader>

      <div className="container page-body dashboard">
        {!isSupabaseConfigured ? (
          <Alert variant="warning" title="The database is not connected">
            The admin dashboard needs Supabase. Follow docs/SUPABASE_SETUP.md and docs/PHASE5_SETUP.md.
          </Alert>
        ) : (
          <>
            {countsError && (
              <Alert variant="error" role="alert" title="We could not load the totals">
                Check your connection. If this keeps happening, make sure the Phase 5 SQL was run.
              </Alert>
            )}

            <div className="stat-grid stat-grid--five">
              <StatCard label="Awaiting review" value={value("pending")} icon={Inbox} tone="pending" />
              <StatCard label="Verified" value={value("verified")} icon={ShieldCheck} tone="verified" />
              <StatCard label="In progress" value={value("in_progress")} icon={Wrench} tone="in_progress" />
              <StatCard label="Resolved" value={value("resolved")} icon={CircleCheck} tone="resolved" />
              <StatCard label="Rejected" value={value("rejected")} icon={CircleX} tone="rejected" />
            </div>

            {deleted && (
              <Alert variant={filesLeft ? "warning" : "success"} role="status">
                {filesLeft
                  ? `CBD-${String(deleted).padStart(5, "0")} was deleted, but some photo files could not be removed from storage.`
                  : `CBD-${String(deleted).padStart(5, "0")} was deleted.`}
              </Alert>
            )}

            <nav className="tabs admin-subtabs" aria-label="Admin sections">
              <Link to="/admin" className="tabs__link" aria-current={tab === "queue" ? "page" : undefined}>
                Review queue
              </Link>
              <Link to="/admin?tab=users" className="tabs__link" aria-current={tab === "users" ? "page" : undefined}>
                Users
              </Link>
              <Link to="/admin?tab=comments" className="tabs__link" aria-current={tab === "comments" ? "page" : undefined}>
                Comments
              </Link>
              <Link to="/admin?tab=audit" className="tabs__link" aria-current={tab === "audit" ? "page" : undefined}>
                Activity log
              </Link>
              <Link to="/admin?tab=insights" className="tabs__link" aria-current={tab === "insights" ? "page" : undefined}>
                Insights
              </Link>
            </nav>

            {tab === "insights" ? <AdminInsights /> : tab === "users" ? <AdminUsers /> : tab === "comments" ? <AdminComments /> : tab === "audit" ? <AdminAudit /> : <AdminQueue onChanged={loadCounts} />}
          </>
        )}
      </div>
    </>
  );
}
