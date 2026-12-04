import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { homeForRole, safeReturnPath } from "@/lib/redirects";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Loading from "./Loading";

export default function GuestOnly() {
  const { initializing, session, profile, profileStatus, signOut, refreshProfile } = useAuth();
  const location = useLocation();

  if (initializing) return <Loading label="Checking your session…" />;
  if (!session) return <Outlet />;
  if (profileStatus === "loading" || profileStatus === "idle") return <Loading label="Signing you in…" />;

  if (profileStatus === "ready" && profile) {
    const target = safeReturnPath(location.state?.from, profile.role) ?? homeForRole(profile.role);
    return <Navigate to={target} replace />;
  }

  return (
    <div className="container page-body dashboard">
      <Alert variant="error" role="alert" title="We could not finish signing you in">
        Your account profile could not be loaded. Try again, or log out and contact the site administrator.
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
