export function homeForRole(role) {
  return role === "admin" ? "/admin" : "/dashboard";
}

const PROTECTED_PREFIXES = ["/dashboard", "/admin", "/profile", "/report", "/my-reports"];

export function safeReturnPath(from, role) {
  if (typeof from !== "string" || !from.startsWith("/") || from.startsWith("//")) return null;
  if (!PROTECTED_PREFIXES.some((prefix) => from === prefix || from.startsWith(`${prefix}/`))) return null;
  if (from.startsWith("/admin") && role !== "admin") return null;
  return from;
}
