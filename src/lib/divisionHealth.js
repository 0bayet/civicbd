import { getCategory } from "@/data/categories";
import { districtOf, divisionOf } from "./places";

export function reportsInDivision(issues, divisionId) {
  return divisionId ? issues.filter((issue) => divisionOf(issue) === divisionId) : issues;
}

export function reportsInDistrict(issues, districtId) {
  return issues.filter((issue) => districtOf(issue)?.id === districtId);
}

export function getHealth(reports) {
  const total = reports.length;
  const resolved = reports.filter((issue) => issue.status === "resolved").length;

  const byCategory = {};
  reports.forEach((issue) => {
    byCategory[issue.category] = (byCategory[issue.category] ?? 0) + 1;
  });
  const [topId, topCount] = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0] ?? [];

  return {
    total,
    resolved,
    rate: total ? Math.round((resolved / total) * 100) : null,
    topCategory: topId ? { ...getCategory(topId), count: topCount } : null,
  };
}

export function getDivisionHealth(issues, divisionId) {
  return getHealth(reportsInDivision(issues, divisionId));
}
