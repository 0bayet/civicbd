import { lazy, Suspense, useEffect, useState } from "react";
import { BellRing, Save, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { CATEGORIES } from "@/data/categories";
import { fetchAlertPreferences, saveAlertPreferences, deleteAlertPreferences } from "@/lib/alerts";
import {
  ALERT_RADII,
  emptyAlertForm,
  alertFormFromRow,
  toggleCategory,
  validateAlertForm,
  friendlyAlertError,
} from "@/lib/alertHelpers";
import Alert from "../ui/Alert";
import Button from "../ui/Button";

const LocationPicker = lazy(() => import("../forms/LocationPicker"));

export default function NearbyAlertSettings() {
  const { user } = useAuth();
  const [form, setForm] = useState(emptyAlertForm());
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [place, setPlace] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    let active = true;
    fetchAlertPreferences()
      .then(({ prefs }) => {
        if (!active) return;
        setForm(alertFormFromRow(prefs));
        setSaved(Boolean(prefs));
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!String(form.latitude).trim() || !String(form.longitude).trim()) {
      setPlace(null);
      return undefined;
    }
    let active = true;
    import("@/lib/geo").then(({ locate }) => active && setPlace(locate(form.latitude, form.longitude)));
    return () => {
      active = false;
    };
  }, [form.latitude, form.longitude]);

  const update = (patch) => {
    setForm((current) => ({ ...current, ...patch }));
    setMessage({ type: "", text: "" });
  };

  async function save(event) {
    event.preventDefault();
    if (busy || !user) return;
    const problem = validateAlertForm(form, place);
    if (problem) return setMessage({ type: "error", text: problem });
    setBusy(true);
    try {
      const { prefs, error } = await saveAlertPreferences(form, user.id);
      if (error) setMessage({ type: "error", text: friendlyAlertError(error) });
      else {
        setForm(alertFormFromRow(prefs));
        setSaved(true);
        setMessage({ type: "success", text: form.enabled ? "Alerts are on. We will tell you about new issues near this spot." : "Saved. Alerts are paused." });
      }
    } catch {
      setMessage({ type: "error", text: friendlyAlertError({ name: "AuthRetryableFetchError" }) });
    }
    setBusy(false);
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    const { error } = await deleteAlertPreferences();
    if (error) setMessage({ type: "error", text: friendlyAlertError(error) });
    else {
      setForm(emptyAlertForm());
      setSaved(false);
      setMessage({ type: "success", text: "Nearby alerts were turned off and your spot was removed." });
    }
    setBusy(false);
  }

  if (loading) return null;
  const all = form.categories.length === 0;

  return (
    <section className="card card--padded alert-settings" aria-labelledby="alerts-title">
      <h2 className="card__title" id="alerts-title">
        <BellRing size={18} aria-hidden="true" /> Nearby issue alerts
      </h2>
      <p className="aside-text">Get a notification when someone reports a new issue near a spot you choose. You get one alert per report.</p>

      <form onSubmit={save} noValidate className="alert-settings__form">
        <label className="checkbox">
          <input type="checkbox" checked={form.enabled} onChange={(event) => update({ enabled: event.target.checked })} />
          <span>Send me alerts</span>
        </label>

        <fieldset className="alert-settings__group">
          <legend className="field__label">Distance</legend>
          <div className="map-filters__chips" role="radiogroup">
            {ALERT_RADII.map((km) => (
              <button key={km} type="button" role="radio" aria-checked={Number(form.radius) === km} className={Number(form.radius) === km ? "is-on" : undefined} onClick={() => update({ radius: km })}>
                {km} km
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="alert-settings__group">
          <legend className="field__label">Categories</legend>
          <div className="map-filters__chips">
            <button type="button" className={all ? "is-on" : undefined} aria-pressed={all} onClick={() => update({ categories: [] })}>
              All
            </button>
            {CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                className={form.categories.includes(category.id) ? "is-on" : undefined}
                aria-pressed={form.categories.includes(category.id)}
                onClick={() => update({ categories: toggleCategory(form.categories, category.id) })}
              >
                {category.shortLabel}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="alert-settings__group">
          <span className="field__label">Your spot</span>
          <Suspense fallback={<div className="location-picker__map" aria-busy="true" />}>
            <LocationPicker latitude={form.latitude} longitude={form.longitude} place={place} onChange={({ latitude, longitude }) => update({ latitude, longitude })} />
          </Suspense>
          <label className="field__label" htmlFor="alert-label">
            Name this spot (optional)
          </label>
          <input id="alert-label" className="input" type="text" maxLength={120} placeholder="e.g. Home, Office" value={form.label} onChange={(event) => update({ label: event.target.value })} />
        </div>

        {message.text && (
          <Alert variant={message.type} role={message.type === "error" ? "alert" : "status"}>
            {message.text}
          </Alert>
        )}
        <div className="resolution__buttons">
          <Button type="submit" icon={Save} disabled={busy}>
            {busy ? "Saving…" : "Save alert settings"}
          </Button>
          {saved && (
            <Button variant="ghost" icon={Trash2} disabled={busy} onClick={remove}>
              Remove my spot
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
