import { DIVISIONS } from "../data/divisions.js";
import { districtOf, divisionOf } from "./places.js";

const DAY = 86400000;

export function isCounted(issue) {
  return Boolean(issue) && issue.status !== "rejected" && !issue.duplicateOf;
}

function divisionIdOf(issue) {
  const raw = issue.division ?? divisionOf(issue);
  if (!raw) return null;
  const text = String(raw).toLowerCase();
  return DIVISIONS.find((item) => item.id === text || item.name.toLowerCase() === text)?.id ?? null;
}

export function percent(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

export function daysBetween(from, to) {
  const a = Date.parse(from);
  const b = Date.parse(to);
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return null;
  return (b - a) / DAY;
}

export function computeStats(issues, categories = [], now = Date.now()) {
  const list = (issues ?? []).filter(isCounted);
  const count = (status) => list.filter((issue) => issue.status === status).length;
  const resolved = list.filter((issue) => issue.status === "resolved");
  const durations = resolved.map((issue) => daysBetween(issue.createdAt, issue.resolvedAt)).filter((value) => value !== null);
  const avgDays = durations.length ? Math.round((durations.reduce((sum, value) => sum + value, 0) / durations.length) * 10) / 10 : null;

  const byCategory = categories.map((category) => {
    const items = list.filter((issue) => issue.category === category.id);
    return { id: category.id, label: category.shortLabel ?? category.label ?? category.id, total: items.length, resolved: items.filter((i) => i.status === "resolved").length };
  }).sort((a, b) => b.total - a.total);

  const byDivision = DIVISIONS.map((division) => {
    const items = list.filter((issue) => divisionIdOf(issue) === division.id);
    const done = items.filter((issue) => issue.status === "resolved").length;
    return { id: division.id, name: division.name, total: items.length, resolved: done, rate: percent(done, items.length) };
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

  const districts = new Map();
  for (const issue of list) {
    const place = districtOf(issue);
    const key = issue.district ?? place?.id;
    if (!key) continue;
    const entry = districts.get(key) ?? { id: key, name: place?.name ?? key, total: 0, resolved: 0 };
    entry.total += 1;
    if (issue.status === "resolved") entry.resolved += 1;
    districts.set(key, entry);
  }
  const topDistricts = [...districts.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)).slice(0, 10);

  const since = now - 30 * DAY;
  const recent = list.filter((issue) => Date.parse(issue.createdAt ?? issue.date) >= since).length;
  const recentlyResolved = resolved.filter((issue) => Date.parse(issue.resolvedAt ?? "") >= since).length;
  const rated = list.filter((issue) => issue.ratingCount > 0);
  const ratingCount = rated.reduce((sum, issue) => sum + issue.ratingCount, 0);
  const avgRating = ratingCount ? Math.round((rated.reduce((sum, issue) => sum + issue.avgRating * issue.ratingCount, 0) / ratingCount) * 10) / 10 : null;

  return {
    total: list.length,
    pending: count("pending"),
    verified: count("verified"),
    inProgress: count("in_progress"),
    resolved: resolved.length,
    rate: percent(resolved.length, list.length),
    avgDays,
    recent,
    recentlyResolved,
    avgRating,
    ratingCount,
    byCategory,
    byDivision,
    topDistricts,
  };
}
