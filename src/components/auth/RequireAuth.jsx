import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Loading from "./Loading";

export default function RequireAuth() {
  const { configured, initializing, session, profileStatus, refreshProfile, signOut } = useAuth();
  const location = useLocation();

  if (!configured) {
    return (
      <div className="container page-body">
        <Alert variant="warning" title="Accounts are not configured">
          Supabase credentials are missing, so protected pages are unavailable. See docs/SUPABASE_SETUP.md.
        </Alert>
      </div>
    );
  }
  if (initializing) return <Loading label="Checking your session…" />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (profileStatus === "loading" || profileStatus === "idle") return <Loading label="Loading your account…" />;

  if (profileStatus === "error" || profileStatus === "missing") {
    return (
      <div className="container page-body dashboard">
        <Alert
          variant="error"
          role="alert"
          title={profileStatus === "missing" ? "Your profile was not found" : "We could not load your profile"}
        >
          {profileStatus === "missing"
            ? "Your account exists but has no profile record. Contact the site administrator."
            : "Check your connection and try again."}
        </Alert>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <Button onClick={refreshProfile}>Try again</Button>
          <Button variant="outline" onClick={signOut}>
            Log out
          </Button>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
