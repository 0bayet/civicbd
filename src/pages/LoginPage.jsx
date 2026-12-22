import AuthShell from "@/components/forms/AuthShell";
import LoginForm from "@/components/forms/LoginForm";
import usePageTitle from "@/hooks/usePageTitle";

export default function LoginPage() {
  usePageTitle("Log in");
  return (
    <AuthShell mode="login" title="Welcome back" description="Log in to follow the reports you have made and supported.">
      <LoginForm />
    </AuthShell>
  );
}
