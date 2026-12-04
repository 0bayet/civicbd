import { Outlet } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import PageHeader from "@/components/ui/PageHeader";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import usePageTitle from "@/hooks/usePageTitle";

function Forbidden() {
  usePageTitle("Not authorised");
  return (
    <>
      <PageHeader eyebrow="Administration" title="Not authorised" />
      <div className="container page-body dashboard">
        <Alert variant="error" role="alert" title="Administrator access required">
          Your account does not have permission to open this page.
        </Alert>
        <div>
          <Button href="/dashboard" icon={ShieldAlert}>
            Go to my dashboard
          </Button>
        </div>
      </div>
    </>
  );
}

export default function RequireAdmin() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Outlet /> : <Forbidden />;
}
