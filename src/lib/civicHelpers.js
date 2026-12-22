export const LEVELS = [
  { id: 0, name: "Newcomer", min: 0 },
  { id: 1, name: "Neighbour", min: 25 },
  { id: 2, name: "Helper", min: 75 },
  { id: 3, name: "Guardian", min: 150 },
  { id: 4, name: "Civic Hero", min: 300 },
];

export function levelFor(points) {
  const value = Math.max(0, Number(points) || 0);
  let index = 0;
  LEVELS.forEach((level, i) => {
    if (value >= level.min) index = i;
  });
  const current = LEVELS[index];
  const next = LEVELS[index + 1] ?? null;
  const progress = next ? Math.round(((value - current.min) / (next.min - current.min)) * 100) : 100;
  return { ...current, next, progress, toNext: next ? next.min - value : 0 };
}

export function shiftMonth(month, delta) {
  const match = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  if (!match) return month;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month) {
  const match = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  if (!match) return "";
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function currentMonth(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}
