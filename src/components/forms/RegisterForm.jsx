import { useState } from "react";
import { Link } from "react-router-dom";
import { UserPlus, Check, Circle } from "lucide-react";
import { checkPassword, validateRegister } from "@/lib/validators";
import { supabase } from "@/lib/supabaseClient";
import { friendlyAuthError } from "@/lib/authErrors";
import { useAuth } from "@/context/AuthContext";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import PasswordField from "./PasswordField";

const INITIAL = { name: "", email: "", password: "", confirmPassword: "", agree: false };
const ORDER = ["name", "email", "password", "confirmPassword", "agree"];

const PASSWORD_RULES = [
  { key: "length", label: "At least 8 characters" },
  { key: "letter", label: "Contains a letter" },
  { key: "number", label: "Contains a number" },
];

export default function RegisterForm() {
  const [values, setValues] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const { configured } = useAuth();

  const passwordChecks = checkPassword(values.password);

  function setField(name, value) {
    const next = { ...values, [name]: value };
    setValues(next);
    setFormError("");
    if (errors[name] || (name === "password" && errors.confirmPassword)) {
      const found = validateRegister(next);
      setErrors((current) => ({
        ...current,
        [name]: found[name],
        ...(name === "password" && current.confirmPassword ? { confirmPassword: found.confirmPassword } : {}),
      }));
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const found = validateRegister(values);
    setErrors(found);
    const first = ORDER.find((name) => found[name]);
    if (first) {
      document.getElementById(`register-${first}`)?.focus();
      return;
    }
    if (!supabase) return;
    setSubmitting(true);
    setFormError("");
    const email = values.email.trim();
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: values.password,
        options: {
          data: { full_name: values.name.trim() },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });
      if (error) {
        setFormError(friendlyAuthError(error, "register"));
      } else if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setFormError(friendlyAuthError({ code: "user_already_exists" }, "register"));
      } else if (!data.session) {
        setPendingEmail(email);
      }
    } catch (caught) {
      setFormError(friendlyAuthError(caught, "register"));
    }
    setSubmitting(false);
  }

  if (pendingEmail) {
    return (
      <div className="form-grid auth__form">
        <Alert variant="success" role="status" title="Check your email">
          We sent a confirmation link to {pendingEmail}. Open it to activate your account, then log in.
        </Alert>
        <Button href="/login" size="lg" block>
          Go to log in
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="form-grid auth__form">
      <FormField id="register-name" label="Full name" required error={errors.name}>
        {(props) => (
          <input
            {...props}
            className="input"
            type="text"
            autoComplete="name"
            value={values.name}
            onChange={(event) => setField("name", event.target.value)}
          />
        )}
      </FormField>

      <FormField id="register-email" label="Email address" required error={errors.email}>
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

      <FormField id="register-password" label="Password" required error={errors.password}>
        {(props) => (
          <PasswordField
            {...props}
            autoComplete="new-password"
            value={values.password}
            onChange={(event) => setField("password", event.target.value)}
          />
        )}
      </FormField>

      <ul className="password-rules" aria-label="Password requirements">
        {PASSWORD_RULES.map((rule) => {
          const met = passwordChecks[rule.key];
          const Icon = met ? Check : Circle;
          return (
            <li key={rule.key} className={met ? "password-rules__item is-met" : "password-rules__item"}>
              <Icon size={14} aria-hidden="true" />
              {rule.label}
              <span className="visually-hidden">{met ? " (met)" : " (not met yet)"}</span>
            </li>
          );
        })}
      </ul>

      <FormField id="register-confirmPassword" label="Confirm password" required error={errors.confirmPassword}>
        {(props) => (
          <PasswordField
            {...props}
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={(event) => setField("confirmPassword", event.target.value)}
          />
        )}
      </FormField>

      <div>
        <label className="checkbox" htmlFor="register-agree">
          <input
            id="register-agree"
            type="checkbox"
            checked={values.agree}
            aria-invalid={errors.agree ? "true" : undefined}
            aria-describedby={errors.agree ? "register-agree-error" : undefined}
            onChange={(event) => setField("agree", event.target.checked)}
          />
          <span>
            I have read the <Link to="/privacy">privacy policy</Link>.
          </span>
        </label>
        {errors.agree && (
          <p className="field__error" id="register-agree-error">
            {errors.agree}
          </p>
        )}
      </div>

      {!configured && (
        <Alert variant="warning" title="Accounts are not configured">
          Supabase credentials are missing. See docs/SUPABASE_SETUP.md.
        </Alert>
      )}
      {formError && (
        <Alert variant="error" role="alert" title="Could not create your account">
          {formError}
        </Alert>
      )}

      <Button type="submit" size="lg" block icon={UserPlus} disabled={submitting || !configured} aria-busy={submitting}>
        {submitting ? "Creating account…" : "Create account"}
      </Button>

      <p className="auth__switch">
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </form>
  );
}
