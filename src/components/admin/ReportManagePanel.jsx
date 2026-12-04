import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Pencil, Trash2, ImageOff, Save } from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { deleteReport, updateReport, removeReportPhoto } from "@/lib/adminReports";
import { validateReportEdit, reportEditChanged, validateReason, friendlyManageError, REASON_LIMIT } from "@/lib/adminHelpers";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";

export default function ReportManagePanel({ report, onChanged }) {
  const navigate = useNavigate();
  const [values, setValues] = useState({
    title: report.title,
    description: report.description,
    category: report.category,
    location: report.location_text,
  });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");

  function setField(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
    setMessage({ type: "", text: "" });
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const found = validateReportEdit(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (!reportEditChanged(report, values)) {
      setMessage({ type: "error", text: "Nothing was changed." });
      return;
    }
    setBusy(true);
    try {
      const { error } = await updateReport({ reportId: report.id, ...values });
      if (error) setMessage({ type: "error", text: friendlyManageError(error) });
      else {
        setMessage({ type: "success", text: "The report was updated." });
        onChanged();
      }
    } catch {
      setMessage({ type: "error", text: "We could not reach the server. Check your internet connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto(which) {
    if (busy) return;
    setBusy(true);
    try {
      const { error, fileLeft } = await removeReportPhoto({ reportId: report.id, which });
      if (error) setMessage({ type: "error", text: friendlyManageError(error) });
      else {
        setMessage({
          type: fileLeft ? "error" : "success",
          text: fileLeft ? "The photo was detached from the report, but the file could not be deleted from storage." : "The photo was removed.",
        });
        onChanged();
      }
    } catch {
      setMessage({ type: "error", text: "We could not reach the server. Check your internet connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  async function remove(event) {
    event.preventDefault();
    if (busy) return;
    const problem = validateReason(reason, "deleting this report");
    setReasonError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const { error, filesLeft } = await deleteReport({ reportId: report.id, reason });
      if (error) {
        setMessage({ type: "error", text: friendlyManageError(error) });
        return;
      }
      navigate("/admin", { replace: true, state: { deleted: report.ref_no, filesLeft } });
    } catch {
      setMessage({ type: "error", text: "We could not reach the server. Check your internet connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card card--padded admin-panel" aria-labelledby="manage-report-title">
      <h2 className="card__title" id="manage-report-title">
        <Pencil size={16} aria-hidden="true" /> Edit or remove
      </h2>

      <form onSubmit={save} noValidate className="admin-panel">
        <FormField id="edit-title" label="Title" error={errors.title} count={values.title.length} max={90}>
          {(props) => <input {...props} className="input" type="text" maxLength={90} value={values.title} onChange={(event) => setField("title", event.target.value)} />}
        </FormField>
        <FormField id="edit-category" label="Category" error={errors.category}>
          {(props) => (
            <select {...props} className="select" value={values.category} onChange={(event) => setField("category", event.target.value)}>
              {CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField id="edit-location" label="Location" error={errors.location} count={values.location.length} max={120}>
          {(props) => <input {...props} className="input" type="text" maxLength={120} value={values.location} onChange={(event) => setField("location", event.target.value)} />}
        </FormField>
        <FormField id="edit-description" label="Description" error={errors.description} count={values.description.length} max={1000}>
          {(props) => <textarea {...props} className="textarea" rows={5} maxLength={1000} value={values.description} onChange={(event) => setField("description", event.target.value)} />}
        </FormField>
        <Button type="submit" variant="secondary" icon={Save} disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
      </form>

      {(report.image_path || report.after_image_path) && (
        <div className="admin-panel">
          <p className="field__label">Photos</p>
          <div className="form-actions">
            {report.image_path && (
              <Button variant="secondary" size="sm" icon={ImageOff} disabled={busy} onClick={() => removePhoto("before")}>
                Remove report photo
              </Button>
            )}
            {report.after_image_path && (
              <Button variant="secondary" size="sm" icon={ImageOff} disabled={busy} onClick={() => removePhoto("after")}>
                Remove resolution photo
              </Button>
            )}
          </div>
        </div>
      )}

      {message.text && (
        <Alert variant={message.type} role={message.type === "error" ? "alert" : "status"}>
          {message.text}
        </Alert>
      )}

      <div className="admin-danger">
        <h3 className="card__title">Delete this report</h3>
        {confirmDelete ? (
          <form onSubmit={remove} noValidate className="admin-panel">
            <Alert variant="warning" title="This cannot be undone">
              The report, its history, notes, supporters and photos are deleted for good. The reason is kept in the activity log.
            </Alert>
            <FormField id="delete-reason" label="Reason for deleting" required error={reasonError} count={reason.length} max={REASON_LIMIT}>
              {(props) => <textarea {...props} className="textarea" rows={2} maxLength={REASON_LIMIT} value={reason} onChange={(event) => setReason(event.target.value)} />}
            </FormField>
            <div className="form-actions">
              <Button type="submit" icon={Trash2} className="btn--danger" disabled={busy}>
                {busy ? "Deleting…" : "Delete permanently"}
              </Button>
              <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button variant="secondary" icon={Trash2} onClick={() => setConfirmDelete(true)}>
            Delete report
          </Button>
        )}
      </div>
    </section>
  );
}
