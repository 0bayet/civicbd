import { useState } from "react";
import { getCategory } from "@/data/categories";
import { CATEGORY_PHOTOS } from "@/data/categoryImages";

const SAMPLE_PHOTOS = {
  roads: "/images/thumb-pothole.jpg",
  waste: "/images/thumb-garbage.jpg",
  streetlight: "/images/thumb-streetlight.jpg",
};

function sampleFor(issue) {
  const pool = CATEGORY_PHOTOS[issue.category] ?? [];
  if (pool.length) {
    const seed = [...String(issue.id)].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    return pool[seed % pool.length];
  }
  return SAMPLE_PHOTOS[issue.category] || null;
}

export function pickPhoto(issue) {
  if (issue.source === "db") return issue.photo || null;
  return issue.photo || issue.imageUrl || sampleFor(issue);
}

export default function IssuePhoto({ issue, className = "", tall = false }) {
  const [failed, setFailed] = useState(false);
  const { icon: Icon, label } = getCategory(issue.category);
  const src = pickPhoto(issue);

  if (!src || failed) {
    return (
      <span className={`issue-photo issue-photo--empty tone-${issue.category} ${tall ? "issue-photo--tall" : ""} ${className}`.trim()} role="img" aria-label={`${label} report (no photo)`}>
        <Icon size={30} strokeWidth={1.8} aria-hidden="true" />
        <span className="issue-photo__note">No photo yet</span>
      </span>
    );
  }
  return (
    <span className={`issue-photo ${tall ? "issue-photo--tall" : ""} ${className}`.trim()}>
      <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
    </span>
  );
}
