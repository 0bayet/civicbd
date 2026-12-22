import { supabase, isSupabaseConfigured } from "./supabaseClient";
import { DEMO_ISSUES } from "@/data/demoIssues";
import { formatRef, isUuid } from "./reportHelpers";

const BUCKET = "report-images";
const COLUMNS =
  "id, ref_no, title, description, category, status, location_text, latitude, longitude, image_path, after_image_path, created_at, updated_at, supporters, district, division, resolution_note, resolved_at, verification, reopen_count, duplicate_of, duplicate_count, avg_rating, rating_count";
const MAX_ROWS = 1000;
const MAX_PHOTOS = 120;
const TTL_MS = 30_000;

export const usingDatabase = isSupabaseConfigured;

export function normalizeRow(row, photos = {}) {
  return {
    id: row.id,
    refNo: row.ref_no,
    ref: formatRef(row.ref_no),
    title: row.title,
    description: row.description,
    category: row.category,
    status: row.status,
    location: row.location_text,
    lat: row.latitude === null || row.latitude === undefined ? null : Number(row.latitude),
    lng: row.longitude === null || row.longitude === undefined ? null : Number(row.longitude),
    date: String(row.created_at).slice(0, 10),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    supporters: row.supporters ?? 0,
    district: row.district ?? null,
    division: row.division ?? null,
    resolutionNote: row.resolution_note ?? "",
    resolvedAt: row.resolved_at ?? null,
    verification: row.verification ?? "none",
    reopenCount: row.reopen_count ?? 0,
    duplicateOf: row.duplicate_of ?? null,
    duplicateCount: row.duplicate_count ?? 0,
    avgRating: row.avg_rating === null || row.avg_rating === undefined ? null : Number(row.avg_rating),
    ratingCount: row.rating_count ?? 0,
    photo: row.image_path ? photos[row.image_path] || "" : "",
    afterPhoto: row.after_image_path ? photos[row.after_image_path] || "" : "",
    source: "db",
  };
}

async function signPhotos(rows) {
  const paths = [];
  rows.slice(0, MAX_PHOTOS).forEach((row) => {
    if (row.image_path) paths.push(row.image_path);
    if (row.after_image_path) paths.push(row.after_image_path);
  });
  if (paths.length === 0) return {};
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (error || !data) return {};
  return Object.fromEntries(data.filter((item) => item.signedUrl).map((item) => [item.path, item.signedUrl]));
}

let cache = null;
let inflight = null;
const listeners = new Set();

function publish() {
  listeners.forEach((listener) => listener());
}

export function getCachedIssues() {
  if (!usingDatabase) return DEMO_ISSUES;
  return cache ? cache.issues : null;
}

export function subscribeIssues(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function invalidatePublicIssues() {
  if (cache) cache.at = 0;
  if (usingDatabase && listeners.size > 0) loadPublicIssues({ force: true }).catch(() => {});
}

export function isStale() {
  return usingDatabase && (!cache || Date.now() - cache.at > TTL_MS);
}

export async function loadPublicIssues({ force = false } = {}) {
  if (!usingDatabase) return DEMO_ISSUES;
  if (!force && cache && Date.now() - cache.at <= TTL_MS) return cache.issues;
  if (inflight) return inflight;

  inflight = (async () => {
    const { data, error } = await supabase
      .from("public_reports")
      .select(COLUMNS)
      .order("created_at", { ascending: false })
      .limit(MAX_ROWS);
    if (error) throw error;
    const photos = await signPhotos(data);
    const issues = data.map((row) => normalizeRow(row, photos));
    cache = { issues, at: Date.now() };
    return issues;
  })();

  try {
    const issues = await inflight;
    publish();
    return issues;
  } finally {
    inflight = null;
  }
}

export async function loadPublicIssue(id) {
  if (!usingDatabase) return DEMO_ISSUES.find((issue) => issue.id === id) ?? null;
  if (!isUuid(id)) return null;
  const cached = cache?.issues.find((issue) => issue.id === id);
  if (cached) return cached;
  const { data, error } = await supabase.from("public_reports").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return normalizeRow(data, await signPhotos([data]));
}


export async function fetchMyVotes() {
  if (!usingDatabase) return new Set();
  const { data } = await supabase.from("report_votes").select("report_id");
  return new Set((data ?? []).map((row) => row.report_id));
}

export async function setSupport(reportId, supported) {
  const request = supported
    ? supabase.from("report_votes").insert({ report_id: reportId })
    : supabase.from("report_votes").delete().eq("report_id", reportId);
  const { error } = await request;
  if (!error) invalidatePublicIssues();
  return { error };
}


export async function fetchTopContributors(limit = 5) {
  const { data, error } = await supabase.rpc("top_contributors", { p_limit: limit });
  if (error) throw error;
  return (data ?? []).map((row, index) => ({
    id: `c${index}`,
    name: row.display_name,
    area: row.area,
    verified: row.verified_count,
  }));
}

export async function fetchTrendingScores() {
  const { data, error } = await supabase.rpc("trending_reports", { p_limit: 50 });
  if (error || !Array.isArray(data)) return { scores: {}, error: error ?? null };
  return { scores: Object.fromEntries(data.map((row) => [row.id, row.score])), error: null };
}
