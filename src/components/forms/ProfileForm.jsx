import { useState } from "react";
import { Save } from "lucide-react";
import { validateProfile } from "@/lib/validators";
import { updateOwnFullName } from "@/lib/profiles";
import { useAuth } from "@/context/AuthContext";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";

export default function ProfileForm() {
  const { user, profile, setProfile } = useAuth();
  const [name, setName] = useState(profile?.full_name ?? "");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const found = validateProfile({ name });
    setErrors(found);
    if (found.name) {
      document.getElementById("profile-name")?.focus();
      return;
    }
    setSubmitting(true);
    setMessage({ type: "", text: "" });
    try {
      const { profile: updated, error } = await updateOwnFullName(user.id, name);
      if (error || !updated) {
        setMessage({ type: "error", text: "We could not save your changes. Please try again." });
      } else {
        setProfile(updated);
        setMessage({ type: "success", text: "Your profile was updated." });
      }
    } catch {
      setMessage({ type: "error", text: "We could not reach the server. Check your connection and try again." });
    }
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="form-grid auth__form">
      <FormField id="profile-name" label="Full name" required error={errors.name} count={name.length} max={100}>
        {(props) => (
          <input {...props} className="input" type="text" autoComplete="name" maxLength={100} value={name}
            onChange={(event) => { setName(event.target.value); setMessage({ type: "", text: "" }); }} />
        )}
      </FormField>

      <FormField id="profile-email" label="Email address" hint="Your email is managed by your login and cannot be changed here.">
        {(props) => <input {...props} className="input" type="email" value={user?.email ?? ""} readOnly />}
      </FormField>

      <FormField id="profile-role" label="Account type" hint="Set by the site administrator. You cannot change it yourself.">
        {(props) => (
          <input {...props} className="input" type="text" readOnly
            value={profile?.role === "admin" ? "Administrator" : "Resident"} />
        )}
      </FormField>

      {message.text && (
        <Alert variant={message.type} role={message.type === "error" ? "alert" : "status"}>
          {message.text}
        </Alert>
      )}

      <Button type="submit" size="lg" block icon={Save} disabled={submitting} aria-busy={submitting}>
        {submitting ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
