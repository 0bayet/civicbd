import AuthShell from "@/components/forms/AuthShell";
import ForgotPasswordForm from "@/components/forms/ForgotPasswordForm";
import usePageTitle from "@/hooks/usePageTitle";

export default function ForgotPasswordPage() {
  usePageTitle("Reset password");
  return (
    <AuthShell title="Reset your password" description="Enter your email and we will send you a link to choose a new password.">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
