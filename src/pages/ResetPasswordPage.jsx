import AuthShell from "@/components/forms/AuthShell";
import ResetPasswordForm from "@/components/forms/ResetPasswordForm";
import usePageTitle from "@/hooks/usePageTitle";

export default function ResetPasswordPage() {
  usePageTitle("Choose a new password");
  return (
    <AuthShell title="Choose a new password" description="Pick a password you have not used before.">
      <ResetPasswordForm />
    </AuthShell>
  );
}
