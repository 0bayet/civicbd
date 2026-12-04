import { useState } from "react";
import { Lock, Plus } from "lucide-react";
import { addAdminNote } from "@/lib/adminReports";
import { validatePrivateNote, friendlyAdminError, PRIVATE_NOTE_LIMIT } from "@/lib/adminHelpers";
import { formatDate } from "@/lib/format";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";

export default function AdminNotes({ reportId, notes, onAdded }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const problem = validatePrivateNote(text);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const { error: failure } = await addAdminNote(reportId, text);
      if (failure) {
        setError(friendlyAdminError(failure, "note"));
        return;
      }
      setText("");
      onAdded();
    } catch {
      setError("The note could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card card--padded admin-panel" aria-labelledby="notes-title">
      <h2 className="card__title" id="notes-title">
        <Lock size={16} aria-hidden="true" /> Private admin notes
      </h2>
      <p className="aside-text">Visible to administrators only. Notes cannot be edited or deleted.</p>

      <form onSubmit={submit} noValidate className="admin-panel">
        <FormField id="private-note" label="Add a note" error={error} count={text.length} max={PRIVATE_NOTE_LIMIT}>
          {(props) => (
            <textarea
              {...props}
              className="textarea"
              rows={3}
              maxLength={PRIVATE_NOTE_LIMIT}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          )}
        </FormField>
        <Button type="submit" variant="secondary" icon={Plus} disabled={saving}>
          {saving ? "Saving…" : "Add note"}
        </Button>
      </form>

      {notes.length === 0 ? (
        <p className="aside-text">No notes yet.</p>
      ) : (
        <ul className="admin-notes">
          {notes.map((item) => (
            <li key={item.id} className="admin-notes__item">
              <p className="admin-notes__text">{item.note}</p>
              <p className="aside-text">
                {item.author} · {formatDate(item.created_at.slice(0, 10))}
              </p>
            </li>
          ))}
        </ul>
      )}
      {error && !text && (
        <Alert variant="error" role="alert">
          {error}
        </Alert>
      )}
    </section>
  );
}
