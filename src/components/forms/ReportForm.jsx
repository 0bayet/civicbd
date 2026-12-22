import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Send, RotateCcw, CircleCheck, PencilLine, Eye } from "lucide-react";
import { CATEGORIES, getCategory } from "@/data/categories";
import { LIMITS, validateReport, validateImage } from "@/lib/validators";
import { createReport } from "@/lib/reports";
import { buildMatchPayload } from "@/lib/duplicates";
import { recordDuplicateMatches } from "@/lib/duplicateApi";
import { friendlyReportError, formatRef } from "@/lib/reportHelpers";
import { useAuth } from "@/context/AuthContext";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import ImageUpload from "./ImageUpload";
import ExtraPhotoPicker from "./ExtraPhotoPicker";
import SimilarReports from "./SimilarReports";

const LocationPicker = lazy(() => import("./LocationPicker"));

const EMPTY_VALUES = {
  title: "",
  category: "",
  description: "",
  location: "",
  latitude: "",
  longitude: "",
  notes: "",
};

const FIELD_ORDER = ["title", "category", "description", "location", "latitude", "longitude", "notes", "photo"];

export default function ReportForm() {
  const { user } = useAuth();
  const [values, setValues] = useState(EMPTY_VALUES);
  const [photo, setPhoto] = useState(null);
  const [extras, setExtras] = useState([]);
  const [extraProblem, setExtraProblem] = useState("");
  const [errors, setErrors] = useState({});
  const [step, setStep] = useState("edit");
  const [showSummary, setShowSummary] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [savedReport, setSavedReport] = useState(null);
  const [place, setPlace] = useState(null);
  const [disputes, setDisputes] = useState({});
  const matchesRef = useRef([]);

  useEffect(() => {
    if (!values.latitude.trim() || !values.longitude.trim()) {
      setPlace(null);
      return undefined;
    }
    let active = true;
    import("@/lib/geo").then(({ locate }) => active && setPlace(locate(values.latitude, values.longitude)));
    return () => {
      active = false;
    };
  }, [values.latitude, values.longitude]);

  function setCoordinates({ latitude, longitude }) {
    const next = { ...values, latitude, longitude };
    setValues(next);
    setErrors((current) => ({ ...current, latitude: undefined, longitude: undefined }));
  }

  function setField(name, value) {
    const next = { ...values, [name]: value };
    setValues(next);
    if (errors[name]) {
      setErrors((current) => ({ ...current, [name]: validateReport(next, photo, { location: place })[name] }));
    }
  }

  function checkField(name) {
    setErrors((current) => ({ ...current, [name]: validateReport(values, photo, { location: place })[name] }));
  }

  function handlePhoto(file) {
    const problem = validateImage(file);
    if (!problem) setPhoto(file);
    setErrors((current) => ({ ...current, photo: problem || undefined }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const found = validateReport(values, photo, { location: place });
    setErrors(found);

    const firstInvalid = FIELD_ORDER.find((name) => found[name]);
    if (firstInvalid) {
      setShowSummary(true);
      document.getElementById(firstInvalid)?.focus();
      return;
    }
    setShowSummary(false);
    setSubmitError("");
    setStep("review");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function confirmSubmit() {
    if (submitting || !user) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const { report, error, stage } = await createReport(values, photo, user.id, place?.district?.id ?? null, photo ? extras : []);
      if (error) {
        setSubmitError(friendlyReportError(error, stage));
      } else {
        try {
          await recordDuplicateMatches(report.id, buildMatchPayload(matchesRef.current, disputes));
        } catch {
        }
        setSavedReport(report);
        setStep("done");
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (caught) {
      setSubmitError(friendlyReportError(caught, "save"));
    }
    setSubmitting(false);
  }

  function reset() {
    setValues(EMPTY_VALUES);
    setPhoto(null);
    setExtras([]);
    setErrors({});
    setShowSummary(false);
    setSubmitError("");
    setSavedReport(null);
    setDisputes({});
    setStep("edit");
  }

  const errorCount = Object.values(errors).filter(Boolean).length;

  if (step === "done" && savedReport) {
    return (
      <div className="card card--padded confirmation" aria-live="polite">
        <span className="confirmation__icon">
          <CircleCheck size={32} aria-hidden="true" />
        </span>
        <h2>Your report was saved</h2>
        <p className="confirmation__ref">{formatRef(savedReport.ref_no)}</p>
        <p>
          It is now in your account with the status “Pending”. Only you can see it for now; a site administrator will
          review it later. CivicBD is not a government service, so this is not an official complaint.
        </p>
        <div className="form-actions">
          <Button href={`/my-reports/${savedReport.id}`} icon={Eye}>
            View my report
          </Button>
          <Button variant="secondary" icon={RotateCcw} onClick={reset}>
            Report another issue
          </Button>
        </div>
        <p className="field__hint">
          <Link to="/my-reports">See all my reports</Link>
        </p>
      </div>
    );
  }

  if (step === "review") {
    const category = getCategory(values.category);
    return (
      <div className="card card--padded confirmation" aria-live="polite">
        <h2>Review your report</h2>
        <p>Check the details. Nothing is saved until you press “Submit report”.</p>

        <dl className="summary-list">
          <div>
            <dt>Title</dt>
            <dd>{values.title.trim()}</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{category.label}</dd>
          </div>
          <div>
            <dt>Description</dt>
            <dd>{values.description.trim()}</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>
              {values.location.trim()}
              {values.latitude && values.longitude ? ` (${values.latitude}, ${values.longitude})` : ""}
            </dd>
          </div>
          {place?.district && (
            <div>
              <dt>Detected area</dt>
              <dd>
                {place.district.name} district, {place.division.charAt(0).toUpperCase() + place.division.slice(1)} division
              </dd>
            </div>
          )}
          {values.notes.trim() && (
            <div>
              <dt>Notes</dt>
              <dd>{values.notes.trim()}</dd>
            </div>
          )}
          <div>
            <dt>Photo</dt>
            <dd>{photo ? photo.name : "None added"}</dd>
          </div>
        </dl>

        {submitError && (
          <Alert variant="error" role="alert" title="Could not save your report">
            {submitError}
          </Alert>
        )}

        <div className="form-actions">
          <Button icon={Send} onClick={confirmSubmit} disabled={submitting} aria-busy={submitting}>
            {submitting ? "Saving…" : "Submit report"}
          </Button>
          <Button variant="secondary" icon={PencilLine} onClick={() => setStep("edit")} disabled={submitting}>
            Edit this report
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="report-form">
      {showSummary && errorCount > 0 && (
        <Alert variant="error" role="alert" title="Fix the highlighted fields to continue">
          {errorCount === 1 ? "One field needs attention." : `${errorCount} fields need attention.`}
        </Alert>
      )}

      <section className="card card--padded" aria-labelledby="section-problem">
        <h2 className="card__title" id="section-problem">
          The problem
        </h2>
        <p className="card__subtitle">Fields marked with an asterisk are required.</p>

        <div className="form-grid">
          <FormField
            id="title"
            label="Issue title"
            required
            error={errors.title}
            count={values.title.length}
            max={LIMITS.title}
          >
            {(props) => (
              <input
                {...props}
                className="input"
                type="text"
                maxLength={LIMITS.title + 20}
                placeholder="e.g. Deep pothole outside Dhanmondi Lake gate"
                value={values.title}
                onChange={(event) => setField("title", event.target.value)}
                onBlur={() => checkField("title")}
              />
            )}
          </FormField>

          <FormField id="category" label="Category" required error={errors.category}>
            {(props) => (
              <select
                {...props}
                className="select"
                value={values.category}
                onChange={(event) => setField("category", event.target.value)}
                onBlur={() => checkField("category")}
              >
                <option value="">Choose a category</option>
                {CATEGORIES.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.label}
                  </option>
                ))}
              </select>
            )}
          </FormField>

          <FormField
            id="description"
            label="Description"
            required
            error={errors.description}
            count={values.description.length}
            max={LIMITS.description}
            hint="What is wrong, how long has it been like this, and who does it affect?"
          >
            {(props) => (
              <textarea
                {...props}
                className="textarea"
                rows={5}
                placeholder="Describe the problem in a few sentences"
                value={values.description}
                onChange={(event) => setField("description", event.target.value)}
                onBlur={() => checkField("description")}
              />
            )}
          </FormField>
        </div>
      </section>

      <SimilarReports draft={values} disputes={disputes} onDisputesChange={setDisputes} onMatches={(found) => (matchesRef.current = found)} />

      <section className="card card--padded" aria-labelledby="section-location">
        <h2 className="card__title" id="section-location">
          Where is it?
        </h2>

        <div className="form-grid">
          <FormField
            id="location"
            label="Location description"
            required
            error={errors.location}
            count={values.location.length}
            max={LIMITS.location}
            hint="Include a landmark so others can find the spot."
          >
            {(props) => (
              <input
                {...props}
                className="input"
                type="text"
                placeholder="e.g. Road 12, beside Dhanmondi Lake entrance, Dhaka"
                value={values.location}
                onChange={(event) => setField("location", event.target.value)}
                onBlur={() => checkField("location")}
              />
            )}
          </FormField>

          <Suspense fallback={<div className="location-picker__map" aria-busy="true" />}>
            <LocationPicker latitude={values.latitude} longitude={values.longitude} place={place} onChange={setCoordinates} />
          </Suspense>

          <div className="form-grid form-grid--2">
            <FormField
              id="latitude"
              label="Latitude"
              optional
              error={errors.latitude}
              hint="Numbers only, inside Bangladesh."
            >
              {(props) => (
                <input
                  {...props}
                  className="input"
                  type="text"
                  inputMode="decimal"
                  placeholder="23.7461"
                  value={values.latitude}
                  onChange={(event) => setField("latitude", event.target.value)}
                  onBlur={() => checkField("latitude")}
                />
              )}
            </FormField>

            <FormField
              id="longitude"
              label="Longitude"
              optional
              error={errors.longitude}
              hint="Leave both coordinates empty if unsure."
            >
              {(props) => (
                <input
                  {...props}
                  className="input"
                  type="text"
                  inputMode="decimal"
                  placeholder="90.3742"
                  value={values.longitude}
                  onChange={(event) => setField("longitude", event.target.value)}
                  onBlur={() => checkField("longitude")}
                />
              )}
            </FormField>
          </div>

          <FormField
            id="notes"
            label="Additional notes"
            optional
            error={errors.notes}
            count={values.notes.length}
            max={LIMITS.notes}
            hint="Anything else a reviewer should know, such as access, safety or timing."
          >
            {(props) => (
              <textarea
                {...props}
                className="textarea"
                rows={3}
                value={values.notes}
                onChange={(event) => setField("notes", event.target.value)}
                onBlur={() => checkField("notes")}
              />
            )}
          </FormField>
        </div>
      </section>

      <section className="card card--padded" aria-labelledby="section-photo">
        <h2 className="card__title" id="section-photo">
          Photo
        </h2>

        <div className="form-grid">
          <FormField
            id="photo"
            label="Photo of the problem"
            optional
            error={errors.photo}
            hint="JPG, PNG or WebP, up to 5 MB. It is uploaded to your account when you submit the report."
          >
            {(props) => (
              <ImageUpload
                id={props.id}
                file={photo}
                onChange={handlePhoto}
                error={errors.photo}
                describedBy={props["aria-describedby"]}
              />
            )}
          </FormField>
          {photo && (
            <div>
              <p className="field__hint">Up to 3 more photos from other angles (optional).</p>
              <ExtraPhotoPicker files={extras} onChange={setExtras} onProblem={setExtraProblem} />
              {extraProblem && <p className="field__error">{extraProblem}</p>}
            </div>
          )}
        </div>
      </section>

      <div className="form-actions">
        <Button type="submit" size="lg" icon={Eye}>
          Review my report
        </Button>
        <Button variant="ghost" icon={RotateCcw} onClick={reset}>
          Clear form
        </Button>
        <p className="field__hint form-actions__note">You will see a summary first. Nothing is saved until you submit it.</p>
      </div>
    </form>
  );
}
