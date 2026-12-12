export const ALERT_RADII = [1, 3, 5];
export const DEFAULT_RADIUS = 3;
export const ALERT_CATEGORIES = ["roads", "waste", "drainage", "streetlight", "infrastructure", "water", "other"];

export function emptyAlertForm() {
  return { enabled: true, radius: DEFAULT_RADIUS, categories: [], latitude: "", longitude: "", label: "" };
}

export function alertFormFromRow(row) {
  if (!row) return emptyAlertForm();
  return {
    enabled: Boolean(row.enabled),
    radius: row.radius_km,
    categories: Array.isArray(row.categories) ? row.categories : [],
    latitude: String(row.latitude),
    longitude: String(row.longitude),
    label: row.place_label ?? "",
  };
}

export function toggleCategory(categories, id) {
  return categories.includes(id) ? categories.filter((item) => item !== id) : [...categories, id];
}

export function alertRowFromForm(form) {
  return {
    enabled: Boolean(form.enabled),
    radius_km: Number(form.radius),
    categories: ALERT_CATEGORIES.filter((id) => form.categories.includes(id)),
    latitude: Number(form.latitude),
    longitude: Number(form.longitude),
    place_label: String(form.label ?? "").trim() || null,
  };
}

export function validateAlertForm(form, location = null) {
  if (!ALERT_RADII.includes(Number(form.radius))) return "Choose 1, 3 or 5 km.";
  if (String(form.latitude).trim() === "" || String(form.longitude).trim() === "") {
    return "Choose the spot you want alerts for: use your location or tap the map.";
  }
  const lat = Number(form.latitude);
  const lng = Number(form.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return "The coordinates are not valid numbers.";
  if (location && location.status === "outside") return "That spot is outside Bangladesh. Choose a place inside the country.";
  if (location && location.status === "invalid") return "The coordinates are not valid.";
  if (String(form.label ?? "").trim().length > 120) return "Keep the name under 120 characters.";
  return "";
}

export function radiusLabel(km) {
  return `${km} km`;
}

export function friendlyAlertError(error) {
  if (!error) return "";
  const message = String(error.message || "").toLowerCase();
  if (error.name === "AuthRetryableFetchError" || message.includes("failed to fetch") || message.includes("network")) {
    return "We could not reach the server. Check your internet connection and try again.";
  }
  if (message.includes("outside bangladesh")) return "That spot is outside Bangladesh. Choose a place inside the country.";
  if (message.includes("row-level security") || error.code === "42501") return "Your account cannot change alerts right now.";
  return "Your alert settings could not be saved. Please try again.";
}
