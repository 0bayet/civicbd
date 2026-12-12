export const MIN_TITLE_LENGTH = 8;
export const MIN_SCORE = 0.5;
export const MAX_SUGGESTIONS = 3;
export const RECENT_RESOLVED_DAYS = 30;
export const OPEN_STATUSES = ["pending", "verified", "in_progress"];

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "near", "next", "beside", "behind", "opposite", "from", "that", "this", "are", "was", "has", "have",
  "road", "street", "area", "city", "very", "big", "small", "old", "new", "not", "all", "any", "one", "out", "into", "over",
]);

export function tokenize(text) {
  const words = String(text ?? "").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  return [...new Set(words.filter((word) => word.length >= 3 && !STOP_WORDS.has(word)))];
}

export function overlap(a, b) {
  if (a.length === 0 || b.length === 0) return 0;
  const set = new Set(b);
  const shared = a.filter((word) => set.has(word)).length;
  return shared / Math.min(a.length, b.length);
}

export function trigrams(text) {
  const base = String(text ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (base.length === 0) return new Set();
  const padded = `  ${base}  `;
  const grams = new Set();
  for (let i = 0; i < padded.length - 2; i += 1) grams.add(padded.slice(i, i + 3));
  return grams;
}

export function diceSimilarity(a, b) {
  const first = trigrams(a);
  const second = trigrams(b);
  if (first.size === 0 || second.size === 0) return 0;
  let shared = 0;
  first.forEach((gram) => {
    if (second.has(gram)) shared += 1;
  });
  return (2 * shared) / (first.size + second.size);
}

export function titleSimilarity(a, b) {
  return Math.max(overlap(tokenize(a), tokenize(b)), diceSimilarity(a, b));
}

export function parseCoordinate(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (text === "") return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

export function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (degrees) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function distanceScore(meters) {
  if (meters === null || meters === undefined) return 0;
  if (meters <= 150) return 0.4;
  if (meters <= 500) return 0.25;
  if (meters <= 1500) return 0.1;
  return 0;
}

export function formatDistance(meters) {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m away`;
  return `${(meters / 1000).toFixed(1)} km away`;
}

export function isDraftReady(draft) {
  const title = String(draft?.title ?? "").trim();
  const location = String(draft?.location ?? "").trim();
  return title.length >= MIN_TITLE_LENGTH && (Boolean(draft?.category) || location.length >= 5);
}

function isCandidate(issue, now) {
  if (issue.duplicateOf) return false;
  if (OPEN_STATUSES.includes(issue.status)) return true;
  if (issue.status !== "resolved") return false;
  const when = new Date(issue.updatedAt || issue.createdAt || issue.date).getTime();
  if (Number.isNaN(when)) return false;
  return now - when <= RECENT_RESOLVED_DAYS * 86400000;
}

export function scoreIssue(draft, issue) {
  const titleSim = titleSimilarity(draft.title, issue.title);
  const placeSim = overlap(tokenize(draft.location), tokenize(issue.location));
  const sameCategory = Boolean(draft.category) && draft.category === issue.category;

  const draftLat = parseCoordinate(draft.latitude);
  const draftLng = parseCoordinate(draft.longitude);
  const hasPoints = draftLat !== null && draftLng !== null && issue.lat !== null && issue.lat !== undefined && issue.lng !== null && issue.lng !== undefined;
  const meters = hasPoints ? distanceMeters(draftLat, draftLng, issue.lat, issue.lng) : null;
  const near = distanceScore(meters);

  const signals = (titleSim > 0 ? 1 : 0) + (placeSim > 0 ? 1 : 0) + (near > 0 ? 1 : 0);
  if (signals === 0) return { score: 0, reasons: [], meters, ...confidenceOf(0) };
  if (!sameCategory && draft.category && titleSim < 0.6) return { score: 0, reasons: [], meters, ...confidenceOf(0) };

  const score = (sameCategory ? 0.2 : 0) + titleSim * 0.35 + placeSim * 0.2 + near;
  const reasons = [];
  if (sameCategory) reasons.push("Same category");
  if (titleSim >= 0.34) reasons.push("Similar title");
  if (placeSim >= 0.34) reasons.push("Same area");
  if (meters !== null && near > 0) reasons.push(formatDistance(meters));
  return { score, reasons, meters, ...confidenceOf(score) };
}

export const HIGH_CONFIDENCE = 0.75;

export function confidenceOf(score) {
  const clamped = Math.max(0, Math.min(1, score));
  return { percent: Math.round(clamped * 100), confidence: clamped >= HIGH_CONFIDENCE ? "high" : "medium" };
}

export function findSimilarReports(draft, issues, { now = Date.now(), limit = MAX_SUGGESTIONS, ignoreIds = [] } = {}) {
  if (!isDraftReady(draft) || !Array.isArray(issues)) return [];
  const ignored = new Set(ignoreIds);
  return issues
    .filter((issue) => !ignored.has(issue.id) && isCandidate(issue, now))
    .map((issue) => ({ issue, ...scoreIssue(draft, issue) }))
    .filter((item) => item.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || (b.issue.supporters ?? 0) - (a.issue.supporters ?? 0))
    .slice(0, limit);
}

export function suggestionKey(items) {
  return items.map((item) => item.issue.id).join("|");
}

export function buildMatchPayload(items, disputes = {}) {
  return (items ?? []).slice(0, 5).map((item) => {
    const disputed = Object.prototype.hasOwnProperty.call(disputes, item.issue.id);
    return {
      original_id: item.issue.id,
      score: Math.round(Math.max(0, Math.min(1, item.score)) * 100) / 100,
      reasons: item.reasons.slice(0, 5),
      disputed,
      reason: disputed ? String(disputes[item.issue.id] ?? "").trim().slice(0, 300) : "",
    };
  });
}
