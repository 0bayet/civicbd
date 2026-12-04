import { TRACKING_SAMPLES } from "@/data/trackingData";
import { DEMO_ISSUES } from "@/data/demoIssues";
import { STATUSES } from "@/data/statuses";
import { supabase } from "./supabaseClient";
import { usingDatabase } from "./publicIssues";
import { formatRef } from "./reportHelpers";

export function normalizeReportId(raw) {
  const cleaned = String(raw ?? "").trim().replace(/^#/, "").replace(/\s+/g, "").toUpperCase();
  const match = cleaned.match(/^([A-Z]{2,4})-?(\d{1,9})$/);
  return match ? `${match[1]}-${match[2]}` : cleaned;
}

export function parseRefNo(raw) {
  const cleaned = String(raw ?? "").trim().replace(/^#/, "").replace(/\s+/g, "").toUpperCase();
  const match = cleaned.match(/^(?:CBD-?)?(\d{1,9})$/);
  if (!match) return null;
  const number = Number(match[1]);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

export const STATUS_STEPS = STATUSES.map(({ id, label }) => ({ id, label }));

function fromDemoIssue(issue) {
  return {
    id: issue.id,
    title: issue.title,
    location: issue.location,
    category: issue.category,
    status: issue.status,
    steps: { pending: issue.date },
    note: null,
    href: `/issues/${issue.id}`,
  };
}

export function fromTrackRow(row) {
  const steps = {};
  let note = null;
  (row.history ?? []).forEach((entry) => {
    steps[entry.status] = String(entry.at).slice(0, 10);
    if (entry.note) note = entry.note;
  });
  if (!steps.pending) steps.pending = String(row.created_at).slice(0, 10);
  const rejected = row.status === "rejected";
  return {
    id: formatRef(row.ref_no),
    title: row.title || "This report was not accepted",
    location: row.location_text || "",
    category: row.category,
    status: row.status,
    steps,
    note: note ?? (rejected ? "After review this report was not accepted." : null),
    href: rejected ? null : `/issues/${row.id}`,
  };
}

export async function lookupReport(rawId) {
  if (usingDatabase) {
    const refNo = parseRefNo(rawId);
    if (refNo === null) return null;
    const { data, error } = await supabase.rpc("track_report", { p_ref: refNo });
    if (error) throw error;
    return data ? fromTrackRow(data) : null;
  }

  const id = normalizeReportId(rawId);
  return new Promise((resolve) => {
    setTimeout(() => {
      const sample = TRACKING_SAMPLES.find((entry) => entry.id === id);
      if (sample) return resolve({ ...sample, href: null });
      const issue = DEMO_ISSUES.find((entry) => entry.id === id);
      resolve(issue ? fromDemoIssue(issue) : null);
    }, 350);
  });
}
