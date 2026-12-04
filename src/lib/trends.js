import { DEMO_ISSUES } from "@/data/demoIssues";

function runningTotal(issues, days, matches, valueOf) {
  return days.map((day) =>
    issues.filter((issue) => issue.date <= day && matches(issue)).reduce((sum, issue) => sum + valueOf(issue), 0)
  );
}

function sevenDaysBefore(isoDay) {
  const date = new Date(`${isoDay}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 6);
  return date.toISOString().slice(0, 10);
}

export function getTrends(list = DEMO_ISSUES) {
  const issues = [...list].sort((a, b) => a.date.localeCompare(b.date));
  const days = [...new Set(issues.map((issue) => issue.date))];
  const latest = days[days.length - 1];
  const weekStart = latest ? sevenDaysBefore(latest) : "";

  const make = (matches, valueOf = () => 1) => {
    const series = runningTotal(issues, days, matches, valueOf);
    const recent = issues
      .filter((issue) => issue.date >= weekStart && matches(issue))
      .reduce((sum, issue) => sum + valueOf(issue), 0);
    return { series: series.length > 1 ? series : series.length === 1 ? [0, ...series] : [0, 0], recent };
  };

  return {
    total: make(() => true),
    resolved: make((issue) => issue.status === "resolved"),
    inProgress: make((issue) => issue.status === "in_progress"),
    supporters: make(() => true, (issue) => issue.supporters),
  };
}
