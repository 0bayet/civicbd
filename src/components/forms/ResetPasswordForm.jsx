import { useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound } from "lucide-react";
import { validateNewPassword } from "@/lib/validators";
import { supabase } from "@/lib/supabaseClient";
import { friendlyAuthError } from "@/lib/authErrors";
import { useAuth } from "@/context/AuthContext";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import PasswordField from "./PasswordField";

export default function ResetPasswordForm() {
  const { initializing, session, passwordRecovery, signOut } = useAuth();
  const [values, setValues] = useState({ password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const found = validateNewPassword(values);
    setErrors(found);
    const first = ["password", "confirmPassword"].find((name) => found[name]);
    if (first) {
      document.getElementById(`reset-${first}`)?.focus();
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      const { error } = await supabase.auth.updateUser({ password: values.password });
      if (error) {
        setFormError(friendlyAuthError(error, "reset"));
      } else {
        setDone(true);
        await signOut();
      }
    } catch (caught) {
      setFormError(friendlyAuthError(caught, "reset"));
    }
    setSubmitting(false);
  }

  if (done) {
    return (
      <div className="form-grid auth__form">
        <Alert variant="success" role="status" title="Password updated">
          Your password was changed. Log in with the new password.
        </Alert>
        <Button href="/login" size="lg" block>
          Go to log in
        </Button>
      </div>
    );
  }

  if (initializing) {
    return <p className="aside-text" role="status">Checking your reset link…</p>;
  }

  if (!session || !passwordRecovery) {
    return (
      <div className="form-grid auth__form">
        <Alert variant="warning" role="alert" title="This reset link is not valid">
          It may have expired, been used already, or been opened in a different browser than the one you asked from.
        </Alert>
        <Button href="/forgot-password" size="lg" block>
          Request a new link
        </Button>
        <p className="auth__switch">
          <Link to="/login">Back to log in</Link>
        </p>
      </div>
    );
  }

  const setField = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setFormError("");
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="form-grid auth__form">
      <FormField id="reset-password" label="New password" required error={errors.password}
        hint="At least 8 characters with a letter and a number.">
        {(props) => (
          <PasswordField {...props} autoComplete="new-password" value={values.password}
            onChange={(event) => setField("password", event.target.value)} />
        )}
      </FormField>
      <FormField id="reset-confirmPassword" label="Confirm new password" required error={errors.confirmPassword}>
        {(props) => (
          <PasswordField {...props} autoComplete="new-password" value={values.confirmPassword}
            onChange={(event) => setField("confirmPassword", event.target.value)} />
        )}
      </FormField>

      {formError && (
        <Alert variant="error" role="alert" title="Could not update the password">
          {formError}
        </Alert>
      )}

      <Button type="submit" size="lg" block icon={KeyRound} disabled={submitting} aria-busy={submitting}>
        {submitting ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
