import { useState } from "react";
import { Link } from "react-router-dom";
import { LogIn } from "lucide-react";
import { validateLogin } from "@/lib/validators";
import { supabase } from "@/lib/supabaseClient";
import { friendlyAuthError } from "@/lib/authErrors";
import { useAuth } from "@/context/AuthContext";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import PasswordField from "./PasswordField";

export default function LoginForm() {
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const { configured, sessionEnded } = useAuth();

  function setField(name, value) {
    const next = { ...values, [name]: value };
    setValues(next);
    setFormError("");
    if (errors[name]) setErrors((current) => ({ ...current, [name]: validateLogin(next)[name] }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const found = validateLogin(values);
    setErrors(found);
    const first = ["email", "password"].find((name) => found[name]);
    if (first) {
      document.getElementById(`login-${first}`)?.focus();
      return;
    }
    if (!supabase) return;
    setSubmitting(true);
    setFormError("");
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      });
      if (error) {
        setFormError(friendlyAuthError(error, "login"));
        setSubmitting(false);
      }
    } catch (caught) {
      setFormError(friendlyAuthError(caught, "login"));
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="form-grid auth__form">
      <FormField id="login-email" label="Email address" required error={errors.email}>
        {(props) => (
          <input
            {...props}
            className="input"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={values.email}
            onChange={(event) => setField("email", event.target.value)}
          />
        )}
      </FormField>

      <FormField id="login-password" label="Password" required error={errors.password}>
        {(props) => (
          <PasswordField
            {...props}
            autoComplete="current-password"
            value={values.password}
            onChange={(event) => setField("password", event.target.value)}
          />
        )}
      </FormField>

      <p className="auth__switch" style={{ textAlign: "right" }}>
        <Link to="/forgot-password">Forgot your password?</Link>
      </p>

      {!configured && (
        <Alert variant="warning" title="Accounts are not configured">
          Supabase credentials are missing. See docs/SUPABASE_SETUP.md.
        </Alert>
      )}
      {sessionEnded && !formError && (
        <Alert variant="info" role="status" title="Session ended">
          Your session has ended. Please log in again.
        </Alert>
      )}
      {formError && (
        <Alert variant="error" role="alert" title="Could not log in">
          {formError}
        </Alert>
      )}

      <Button type="submit" size="lg" block icon={LogIn} disabled={submitting || !configured} aria-busy={submitting}>
        {submitting ? "Logging in…" : "Log in"}
      </Button>

      <p className="auth__switch">
        New here? <Link to="/register">Create an account</Link>
      </p>
    </form>
  );
}
