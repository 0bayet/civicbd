export const THEME_KEY = "civicbd-theme";

export function normalizeTheme(value) {
  return value === "dark" || value === "light" ? value : "";
}

export function resolveTheme(stored, prefersDark) {
  return normalizeTheme(stored) || (prefersDark ? "dark" : "light");
}

export function readStoredTheme() {
  try {
    return normalizeTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return "";
  }
}

export function systemPrefersDark() {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}
