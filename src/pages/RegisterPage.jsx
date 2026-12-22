import AuthShell from "@/components/forms/AuthShell";
import RegisterForm from "@/components/forms/RegisterForm";
import usePageTitle from "@/hooks/usePageTitle";

export default function RegisterPage() {
  usePageTitle("Create an account");
  return (
    <AuthShell mode="register" title="Create your account" description="Register to report problems and track them until they are fixed.">
      <RegisterForm />
    </AuthShell>
  );
}
