import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, ShieldOff, ShieldCheck, UserCog, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { fetchUsers, setUserBlocked, setUserRole, USER_PAGE_SIZE } from "@/lib/adminUsers";
import { USER_FILTERS, userActions, userStatusLabel, validateReason, friendlyManageError, REASON_LIMIT } from "@/lib/adminHelpers";
import { formatDate } from "@/lib/format";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import FormField from "../ui/FormField";

function ManageUser({ user, currentUserId, onClose, onDone }) {
  const actions = userActions(user, currentUserId);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmRole, setConfirmRole] = useState("");

  async function run(task) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: failure } = await task();
      if (failure) {
        setError(friendlyManageError(failure));
        return;
      }
      onDone();
    } catch {
      setError("We could not reach the server. Check your internet connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function block(event) {
    event.preventDefault();
    const problem = validateReason(reason, "blocking this user");
    setReasonError(problem);
    if (problem) return;
    run(() => setUserBlocked({ userId: user.id, blocked: true, reason }));
  }

  const none = !actions.canBlock && !actions.canUnblock && !actions.canPromote && !actions.canDemote;

  return (
    <section className="card card--padded admin-manage" aria-labelledby="manage-user-title">
      <div className="admin-manage__head">
        <h3 className="card__title" id="manage-user-title">
          <UserCog size={16} aria-hidden="true" /> Manage {user.full_name || user.email}
        </h3>
        <Button variant="ghost" size="sm" icon={X} onClick={onClose}>
          Close
        </Button>
      </div>
      <p className="aside-text">
        {user.email} · joined {formatDate(user.created_at.slice(0, 10))} · {user.report_count} {user.report_count === 1 ? "report" : "reports"}
      </p>
      {user.is_blocked && (
        <Alert variant="warning" title="This user is blocked">
          {user.blocked_reason}
        </Alert>
      )}
      {none && <p className="aside-text">There is nothing to change for your own account.</p>}

      {user.report_count > 0 && (
        <p>
          <Link className="link-arrow" to={`/admin?user=${user.id}&status=all`}>
            See this user&rsquo;s reports
          </Link>
        </p>
      )}

      {actions.canBlock && (
        <form onSubmit={block} noValidate className="admin-panel">
          <FormField id="block-reason" label="Reason for blocking" required error={reasonError} count={reason.length} max={REASON_LIMIT}
            hint="A blocked user can still sign in and read their own reports, but cannot send new reports, photos or support.">
            {(props) => (
              <textarea {...props} className="textarea" rows={2} maxLength={REASON_LIMIT} value={reason} onChange={(event) => setReason(event.target.value)} />
            )}
          </FormField>
          <Button type="submit" variant="secondary" icon={ShieldOff} disabled={busy}>
            {busy ? "Saving…" : "Block user"}
          </Button>
        </form>
      )}

      {actions.canUnblock && (
        <Button variant="secondary" icon={ShieldCheck} disabled={busy} onClick={() => run(() => setUserBlocked({ userId: user.id, blocked: false }))}>
          {busy ? "Saving…" : "Unblock user"}
        </Button>
      )}

      {(actions.canPromote || actions.canDemote) && (
        <div className="admin-panel">
          {confirmRole ? (
            <>
              <Alert variant="warning" title={confirmRole === "admin" ? "Make this user an administrator?" : "Remove administrator access?"}>
                {confirmRole === "admin"
                  ? "Administrators can read every report, change statuses, delete reports and block users."
                  : "They will lose all administrator powers immediately."}
              </Alert>
              <div className="form-actions">
                <Button disabled={busy} onClick={() => run(() => setUserRole({ userId: user.id, role: confirmRole }))}>
                  {busy ? "Saving…" : "Yes, confirm"}
                </Button>
                <Button variant="ghost" onClick={() => setConfirmRole("")}>
                  Cancel
                </Button>
              </div>
            </>
          ) : (
            <Button variant="secondary" icon={UserCog} onClick={() => setConfirmRole(actions.canPromote ? "admin" : "user")}>
              {actions.canPromote ? "Make administrator" : "Remove administrator role"}
            </Button>
          )}
        </div>
      )}

      {error && (
        <Alert variant="error" role="alert">
          {error}
        </Alert>
      )}
    </section>
  );
}

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");
  const [filter, setFilter] = useState("all");
  const [offset, setOffset] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [state, setState] = useState({ loading: true, error: false, users: [], total: 0, summary: null });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: false }));
    try {
      const result = await fetchUsers({ query: applied, filter, offset });
      setState({ loading: false, error: Boolean(result.error), users: result.users, total: result.total, summary: result.summary });
    } catch {
      setState({ loading: false, error: true, users: [], total: 0, summary: null });
    }
  }, [applied, filter, offset]);

  useEffect(() => {
    load();
  }, [load]);

  function search(event) {
    event.preventDefault();
    setOffset(0);
    setApplied(query);
  }

  const selected = state.users.find((item) => item.id === selectedId) ?? null;
  const { summary } = state;

  return (
    <section aria-labelledby="users-title" className="admin-queue">
      <h2 className="visually-hidden" id="users-title">
        Users
      </h2>

      {summary && (
        <p className="aside-text" role="status">
          {summary.users} users · {summary.admins} administrators · {summary.blocked} blocked
        </p>
      )}

      <form className="admin-filters" onSubmit={search} role="search">
        <div className="admin-filters__field admin-filters__field--grow">
          <label className="field__label" htmlFor="user-search">
            Search by name or email
          </label>
          <div className="admin-filters__search">
            <Search size={16} aria-hidden="true" />
            <input id="user-search" className="input" type="search" maxLength={80} value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
        </div>
        <div className="admin-filters__field">
          <label className="field__label" htmlFor="user-filter">
            Show
          </label>
          <select id="user-filter" className="select" value={filter} onChange={(event) => { setFilter(event.target.value); setOffset(0); setSelectedId(null); }}>
            {USER_FILTERS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="secondary" icon={Search}>
          Search
        </Button>
      </form>

      {state.error ? (
        <>
          <Alert variant="error" role="alert" title="We could not load the users">
            Check your connection. If this keeps happening, make sure the Phase 5B SQL was run.
          </Alert>
          <div>
            <Button onClick={load}>Try again</Button>
          </div>
        </>
      ) : state.loading ? (
        <p className="aside-text" role="status">
          Loading users…
        </p>
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <caption>Users</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Status</th>
                  <th scope="col">Reports</th>
                  <th scope="col">Joined</th>
                  <th scope="col">Manage</th>
                </tr>
              </thead>
              <tbody>
                {state.users.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No users match.</td>
                  </tr>
                ) : (
                  state.users.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <span className="table__title">{item.full_name || "No name"}</span>
                        {item.id === me?.id && <span className="aside-text"> (you)</span>}
                      </td>
                      <td>{item.email}</td>
                      <td>
                        <span className={`badge user-badge user-badge--${item.is_blocked ? "blocked" : item.role}`}>{userStatusLabel(item)}</span>
                      </td>
                      <td>{item.report_count}</td>
                      <td>{formatDate(item.created_at.slice(0, 10))}</td>
                      <td>
                        <button type="button" className="link-arrow link-button" onClick={() => setSelectedId(item.id === selectedId ? null : item.id)}>
                          {item.id === selectedId ? "Hide" : "Manage"}
                          <span className="visually-hidden"> {item.full_name || item.email}</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="admin-pager">
            <span className="aside-text">
              {state.total === 0 ? 0 : offset + 1}–{Math.min(offset + USER_PAGE_SIZE, state.total)} of {state.total}
            </span>
            <Button variant="secondary" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - USER_PAGE_SIZE))}>
              Previous
            </Button>
            <Button variant="secondary" size="sm" disabled={offset + USER_PAGE_SIZE >= state.total} onClick={() => setOffset(offset + USER_PAGE_SIZE)}>
              Next
            </Button>
          </div>

          {selected && <ManageUser key={selected.id + String(selected.is_blocked) + selected.role} user={selected} currentUserId={me?.id} onClose={() => setSelectedId(null)} onDone={load} />}
        </>
      )}
    </section>
  );
}
