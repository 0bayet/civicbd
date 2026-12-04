import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail } from "lucide-react";
import { validateForgot } from "@/lib/validators";
import { supabase } from "@/lib/supabaseClient";
import { friendlyAuthError } from "@/lib/authErrors";
import { useAuth } from "@/context/AuthContext";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState("");
  const { configured } = useAuth();

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const found = validateForgot({ email });
    setErrors(found);
    if (found.email) {
      document.getElementById("forgot-email")?.focus();
      return;
    }
    if (!supabase) return;
    setSubmitting(true);
    setFormError("");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error && (error.status === 429 || error.name === "AuthRetryableFetchError")) {
        setFormError(friendlyAuthError(error, "forgot"));
      } else {
        setSent(true);
      }
    } catch (caught) {
      setFormError(friendlyAuthError(caught, "forgot"));
    }
    setSubmitting(false);
  }

  if (sent) {
    return (
      <div className="form-grid auth__form">
        <Alert variant="success" role="status" title="Check your email">
          If an account exists for that address, we sent a link to reset the password. Open the link in this same browser.
        </Alert>
        <Button href="/login" variant="outline" size="lg" block>
          Back to log in
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="form-grid auth__form">
      <FormField id="forgot-email" label="Email address" required error={errors.email}>
        {(props) => (
          <input
            {...props}
            className="input"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setFormError("");
            }}
          />
        )}
      </FormField>

      {!configured && (
        <Alert variant="warning" title="Accounts are not configured">
          Supabase credentials are missing. See docs/SUPABASE_SETUP.md.
        </Alert>
      )}
      {formError && (
        <Alert variant="error" role="alert" title="Could not send the link">
          {formError}
        </Alert>
      )}

      <Button type="submit" size="lg" block icon={Mail} disabled={submitting || !configured} aria-busy={submitting}>
        {submitting ? "Sending…" : "Send reset link"}
      </Button>

      <p className="auth__switch">
        Remembered it? <Link to="/login">Log in</Link>
      </p>
    </form>
  );
}
