import { useState } from "react";
import { Save } from "lucide-react";
import { REPORT_STATUSES, getStatus } from "@/data/statuses";
import { validateStatusChange, friendlyAdminError, nextStatusOptions, NOTE_LIMIT, RESOLVE_NOTE_MIN } from "@/lib/adminHelpers";
import { validateImage } from "@/lib/validators";
import { changeReportStatus } from "@/lib/adminReports";
import { useAuth } from "@/context/AuthContext";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import ImageUpload from "../forms/ImageUpload";

export default function StatusPanel({ report, onChanged }) {
  const { user } = useAuth();
  const suggested = nextStatusOptions(report.status)[0] ?? report.status;
  const [status, setStatus] = useState(suggested);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState("");

  function pickPhoto(file) {
    const problem = file ? validateImage(file) : "";
    setPhotoError(problem);
    setPhoto(problem ? null : file);
  }

  function chooseStatus(next) {
    setStatus(next);
    setError("");
    if (next !== "resolved") {
      setPhoto(null);
      setPhotoError("");
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const check = validateStatusChange({ from: report.status, to: status, note, hasPhoto: Boolean(photo) });
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setSaving(true);
    setError("");
    setSaved("");
    try {
      const { error: failure, stage } = await changeReportStatus({
        reportId: report.id,
        status,
        note,
        photo,
        adminId: user.id,
      });
      if (failure) {
        setError(friendlyAdminError(failure, stage));
        return;
      }
      setSaved(`Status changed to ${getStatus(status).label}.`);
      setNote("");
      setPhoto(null);
      onChanged();
    } catch {
      setError("The change could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card card--padded admin-panel" onSubmit={submit} noValidate aria-labelledby="status-panel-title">
      <h2 className="card__title" id="status-panel-title">
        Update status
      </h2>

      <FormField id="new-status" label="New status">
        {(props) => (
          <select {...props} className="select" value={status} onChange={(event) => chooseStatus(event.target.value)}>
            {REPORT_STATUSES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
                {item.id === report.status ? " (current)" : ""}
              </option>
            ))}
          </select>
        )}
      </FormField>

      <FormField
        id="status-note"
        label={status === "rejected" ? "Reason for rejecting" : status === "resolved" ? "Resolution description" : "Message to the reporter"}
        required={status === "rejected" || status === "resolved"}
        optional={status !== "rejected" && status !== "resolved"}
        hint={
          status === "resolved"
            ? `Say what was done (at least ${RESOLVE_NOTE_MIN} characters). Shown publicly next to the before and after photos, so do not write private details here.`
            : "Shown in the report's status history to the person who reported it. Do not write private details here."
        }
        count={note.length}
        max={NOTE_LIMIT}
      >
        {(props) => (
          <textarea
            {...props}
            className="textarea"
            rows={3}
            maxLength={NOTE_LIMIT}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        )}
      </FormField>

      {status === "resolved" && (
        <FormField
          id="resolution-photo"
          label="After photo"
          required
          error={photoError}
          hint="Required. Shown on the public report so citizens can compare it with the before photo and confirm the fix. JPG, PNG or WebP, up to 5 MB."
        >
          {(props) => (
            <ImageUpload
              id={props.id}
              file={photo}
              onChange={pickPhoto}
              error={photoError}
              describedBy={props["aria-describedby"]}
            />
          )}
        </FormField>
      )}

      {error && (
        <Alert variant="error" role="alert">
          {error}
        </Alert>
      )}
      {saved && (
        <Alert variant="success" role="status">
          {saved}
        </Alert>
      )}

      <Button type="submit" icon={Save} disabled={saving} block>
        {saving ? "Saving…" : "Save status"}
      </Button>
    </form>
  );
}
