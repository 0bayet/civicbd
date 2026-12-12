import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, RotateCcw, Download, CheckSquare } from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import { REPORT_STATUSES } from "@/data/statuses";
import { fetchAdminReports, bulkSetStatus } from "@/lib/adminReports";
import { fetchUserName } from "@/lib/adminUsers";
import { filterAdminReports, canBulkChange, toCsv, friendlyManageError, BULK_LIMIT, NOTE_LIMIT } from "@/lib/adminHelpers";
import { formatRef, isUuid } from "@/lib/reportHelpers";
import { formatDate } from "@/lib/format";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import DataTable from "../ui/DataTable";
import StatusBadge from "../ui/StatusBadge";
import CategoryBadge from "../ui/CategoryBadge";

const CSV_COLUMNS = [
  { header: "Reference", value: (report) => formatRef(report.ref_no) },
  { header: "Title", value: (report) => report.title },
  { header: "Category", value: (report) => report.category },
  { header: "Location", value: (report) => report.location_text },
  { header: "Reported by", value: (report) => report.reporter },
  { header: "Status", value: (report) => report.status },
  { header: "Reported on", value: (report) => report.created_at.slice(0, 10) },
];

function downloadCsv(rows) {
  const blob = new Blob([toCsv(rows, CSV_COLUMNS)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `civicbd-reports-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AdminQueue({ refreshKey = 0, onChanged }) {
  const [params, setParams] = useSearchParams();
  const rawUser = params.get("user") ?? "";
  const userId = isUuid(rawUser) ? rawUser : "";
  const initialStatus = params.get("status");
  const [status, setStatus] = useState(initialStatus === "all" || REPORT_STATUSES.some((item) => item.id === initialStatus) ? initialStatus : "pending");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [state, setState] = useState({ loading: true, error: false, reports: [] });
  const [userName, setUserName] = useState("");
  const [selected, setSelected] = useState(() => new Set());
  const [bulkStatus, setBulkStatus] = useState("verified");
  const [bulkNote, setBulkNote] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMessage, setBulkMessage] = useState({ type: "", text: "" });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: false }));
    try {
      const { reports, error } = await fetchAdminReports({ status, category, userId });
      setState({ loading: false, error: Boolean(error), reports });
    } catch {
      setState({ loading: false, error: true, reports: [] });
    }
  }, [status, category, userId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  useEffect(() => {
    setSelected(new Set());
  }, [status, category, userId, query]);

  useEffect(() => {
    let active = true;
    setUserName("");
    if (userId) fetchUserName(userId).then((name) => active && setUserName(name));
    return () => {
      active = false;
    };
  }, [userId]);

  const shown = useMemo(() => filterAdminReports(state.reports, { query }), [state.reports, query]);
  const filtered = status !== "pending" || category !== "all" || query.trim() !== "" || Boolean(userId);
  const allSelected = shown.length > 0 && shown.every((report) => selected.has(report.id));

  function reset() {
    setStatus("pending");
    setCategory("all");
    setQuery("");
    if (userId) setParams({}, { replace: true });
  }

  function toggle(id) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(shown.slice(0, BULK_LIMIT).map((report) => report.id)));
  }

  async function applyBulk(event) {
    event.preventDefault();
    if (bulkBusy) return;
    const ids = [...selected];
    const check = canBulkChange(ids, bulkStatus, bulkNote);
    if (!check.ok) {
      setBulkMessage({ type: "error", text: check.error });
      return;
    }
    setBulkBusy(true);
    setBulkMessage({ type: "", text: "" });
    try {
      const { result, error } = await bulkSetStatus({ ids, status: bulkStatus, note: bulkNote });
      if (error) {
        setBulkMessage({ type: "error", text: friendlyManageError(error) });
        return;
      }
      setBulkMessage({ type: "success", text: `${result.changed} changed, ${result.skipped} skipped.` });
      setSelected(new Set());
      setBulkNote("");
      await load();
      onChanged?.();
    } catch {
      setBulkMessage({ type: "error", text: "We could not reach the server. Check your internet connection and try again." });
    } finally {
      setBulkBusy(false);
    }
  }

  const columns = [
    {
      key: "select",
      header: (
        <input type="checkbox" aria-label="Select all shown reports" checked={allSelected} onChange={toggleAll} />
      ),
      render: (report) => (
        <input
          type="checkbox"
          aria-label={`Select ${formatRef(report.ref_no)}`}
          checked={selected.has(report.id)}
          disabled={!selected.has(report.id) && selected.size >= BULK_LIMIT}
          onChange={() => toggle(report.id)}
        />
      ),
    },
    { key: "ref", header: "Reference", render: (report) => <span className="table__id">{formatRef(report.ref_no)}</span> },
    { key: "title", header: "Title", render: (report) => <span className="table__title">{report.title}</span> },
    { key: "category", header: "Category", render: (report) => <CategoryBadge category={report.category} /> },
    { key: "location_text", header: "Location" },
    { key: "reporter", header: "Reported by" },
    { key: "status", header: "Status", render: (report) => <StatusBadge status={report.status} /> },
    { key: "date", header: "Reported", render: (report) => formatDate(report.created_at.slice(0, 10)) },
    {
      key: "review",
      header: "Review",
      render: (report) => (
        <Link to={`/admin/reports/${report.id}`} className="link-arrow">
          Open
          <span className="visually-hidden"> {report.title}</span>
        </Link>
      ),
    },
  ];

  return (
    <section aria-labelledby="queue-title" className="admin-queue">
      <h2 className="visually-hidden" id="queue-title">
        Review queue
      </h2>

      {userId && (
        <Alert variant="info" title={`Showing reports by ${userName || "this user"}`}>
          Use Reset to see everyone&rsquo;s reports again.
        </Alert>
      )}

      <div className="admin-filters">
        <div className="admin-filters__field admin-filters__field--grow">
          <label className="field__label" htmlFor="admin-search">
            Search
          </label>
          <div className="admin-filters__search">
            <Search size={16} aria-hidden="true" />
            <input
              id="admin-search"
              className="input"
              type="search"
              placeholder="Title, place or CBD-00042"
              value={query}
              maxLength={80}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
        <div className="admin-filters__field">
          <label className="field__label" htmlFor="admin-status">
            Status
          </label>
          <select id="admin-status" className="select" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            {REPORT_STATUSES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="admin-filters__field">
          <label className="field__label" htmlFor="admin-category">
            Category
          </label>
          <select id="admin-category" className="select" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="all">All categories</option>
            {CATEGORIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.shortLabel}
              </option>
            ))}
          </select>
        </div>
        {filtered && (
          <Button variant="ghost" icon={RotateCcw} onClick={reset}>
            Reset
          </Button>
        )}
        <Button variant="secondary" icon={Download} disabled={shown.length === 0} onClick={() => downloadCsv(shown)}>
          Export CSV
        </Button>
      </div>

      {selected.size > 0 && (
        <form className="card card--padded admin-bulk" onSubmit={applyBulk} noValidate aria-label="Change the selected reports">
          <p className="admin-bulk__count">
            <CheckSquare size={16} aria-hidden="true" /> {selected.size} selected
          </p>
          <div className="admin-filters__field">
            <label className="field__label" htmlFor="bulk-status">
              Set status to
            </label>
            <select id="bulk-status" className="select" value={bulkStatus} onChange={(event) => setBulkStatus(event.target.value)}>
              {REPORT_STATUSES.filter((item) => item.id !== "resolved").map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <span className="field__hint">To resolve a report, open it and add an after photo.</span>
          </div>
          <div className="admin-filters__field admin-filters__field--grow">
            <label className="field__label" htmlFor="bulk-note">
              Message (required to reject)
            </label>
            <input id="bulk-note" className="input" type="text" maxLength={NOTE_LIMIT} value={bulkNote} onChange={(event) => setBulkNote(event.target.value)} />
          </div>
          <Button type="submit" disabled={bulkBusy}>
            {bulkBusy ? "Saving…" : "Apply"}
          </Button>
          <Button variant="ghost" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </form>
      )}
      {bulkMessage.text && (
        <Alert variant={bulkMessage.type} role={bulkMessage.type === "error" ? "alert" : "status"}>
          {bulkMessage.text}
        </Alert>
      )}

      {state.error ? (
        <>
          <Alert variant="error" role="alert" title="We could not load the reports">
            Check your connection and try again. If this keeps happening, make sure the Phase 5 SQL was run.
          </Alert>
          <div>
            <Button onClick={load}>Try again</Button>
          </div>
        </>
      ) : state.loading ? (
        <p className="aside-text" role="status">
          Loading reports…
        </p>
      ) : (
        <>
          <p className="aside-text" role="status">
            {shown.length} {shown.length === 1 ? "report" : "reports"}
            {state.reports.length >= 500 ? " (showing the newest 500)" : ""}
          </p>
          <DataTable
            caption="Review queue"
            columns={columns}
            rows={shown}
            getRowKey={(report) => report.id}
            emptyMessage={filtered ? "No reports match these filters." : "Nothing is waiting for review. Nice work."}
          />
        </>
      )}
    </section>
  );
}
