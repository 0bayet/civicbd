import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, BellOff, CheckCheck, MapPin, MessageSquare, RefreshCw, ShieldAlert, Trash2, X } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import DashboardTabs from "@/components/dashboard/DashboardTabs";
import { useNotifications } from "@/context/NotificationsContext";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  removeNotification,
  removeReadNotifications,
} from "@/lib/notifications";
import {
  NOTIFICATION_PAGE_SIZE,
  countUnread,
  describeNotification,
  friendlyNotificationError,
  notificationLink,
  timeAgo,
} from "@/lib/notificationHelpers";
import NearbyAlertSettings from "@/components/dashboard/NearbyAlertSettings";
import usePageTitle from "@/hooks/usePageTitle";

const ICONS = { status: RefreshCw, comment: MessageSquare, account: ShieldAlert, nearby: MapPin, resolution: CheckCheck, community: MessageSquare };

export default function NotificationsPage() {
  usePageTitle("Notifications");
  const navigate = useNavigate();
  const { refresh } = useNotifications();
  const [state, setState] = useState({ loading: true, error: "", items: [], more: false });
  const [loadingMore, setLoadingMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const { items, error } = await fetchNotifications({ offset: 0 });
      setState({
        loading: false,
        error: error ? friendlyNotificationError(error, "load") : "",
        items,
        more: items.length === NOTIFICATION_PAGE_SIZE,
      });
    } catch {
      setState({ loading: false, error: friendlyNotificationError({ name: "AuthRetryableFetchError" }), items: [], more: false });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function loadMore() {
    if (loadingMore) return;
    setLoadingMore(true);
    setProblem("");
    try {
      const { items, error } = await fetchNotifications({ offset: state.items.length });
      if (error) {
        setProblem(friendlyNotificationError(error, "load"));
        return;
      }
      setState((current) => ({ ...current, items: [...current.items, ...items], more: items.length === NOTIFICATION_PAGE_SIZE }));
    } catch {
      setProblem(friendlyNotificationError({ name: "AuthRetryableFetchError" }));
    } finally {
      setLoadingMore(false);
    }
  }

  async function run(task, stage) {
    if (busy) return false;
    setBusy(true);
    setProblem("");
    try {
      const { error } = await task();
      if (error) {
        setProblem(friendlyNotificationError(error, stage));
        return false;
      }
      return true;
    } catch {
      setProblem(friendlyNotificationError({ name: "AuthRetryableFetchError" }, stage));
      return false;
    } finally {
      setBusy(false);
      refresh();
    }
  }

  async function open(item) {
    if (!item.read_at) {
      setState((current) => ({
        ...current,
        items: current.items.map((entry) => (entry.id === item.id ? { ...entry, read_at: new Date().toISOString() } : entry)),
      }));
      markNotificationRead(item.id).then(refresh).catch(() => {});
    }
    navigate(notificationLink(item));
  }

  async function markOne(item) {
    const ok = await run(() => markNotificationRead(item.id), "read");
    if (ok) {
      setState((current) => ({
        ...current,
        items: current.items.map((entry) => (entry.id === item.id ? { ...entry, read_at: new Date().toISOString() } : entry)),
      }));
    }
  }

  async function markAll() {
    const ok = await run(() => markAllNotificationsRead(), "read");
    if (ok) {
      const stamp = new Date().toISOString();
      setState((current) => ({ ...current, items: current.items.map((entry) => (entry.read_at ? entry : { ...entry, read_at: stamp })) }));
    }
  }

  async function remove(item) {
    const ok = await run(() => removeNotification(item.id), "delete");
    if (ok) setState((current) => ({ ...current, items: current.items.filter((entry) => entry.id !== item.id) }));
  }

  async function clearRead() {
    const ok = await run(() => removeReadNotifications(), "delete");
    if (ok) setState((current) => ({ ...current, items: current.items.filter((entry) => !entry.read_at) }));
  }

  const unread = countUnread(state.items);
  const hasRead = state.items.some((item) => item.read_at);

  return (
    <>
      <PageHeader eyebrow="Notifications" title="Notifications" description="Updates about your reports and your account.">
        <DashboardTabs current="/notifications" />
      </PageHeader>

      <div className="container page-body dashboard">
        <NearbyAlertSettings />
        {state.error ? (
          <>
            <Alert variant="error" role="alert" title="We could not load your notifications">
              {state.error} If this keeps happening, make sure the Phase 6 SQL was run.
            </Alert>
            <div>
              <Button onClick={load}>Try again</Button>
            </div>
          </>
        ) : state.loading ? (
          <p className="aside-text" role="status">
            Loading notifications…
          </p>
        ) : state.items.length === 0 ? (
          <section className="card card--padded notif-empty" aria-labelledby="notif-empty-title">
            <BellOff size={28} aria-hidden="true" />
            <h2 className="aside-title" id="notif-empty-title">
              You have no notifications yet
            </h2>
            <p className="aside-text">When an administrator changes the status of one of your reports, or someone comments on it, you will see it here.</p>
          </section>
        ) : (
          <>
            <div className="notif-bar">
              <p className="aside-text" role="status">
                {unread === 0 ? "You are up to date." : `${unread} unread`}
              </p>
              <div className="notif-bar__actions">
                <Button variant="secondary" size="sm" icon={CheckCheck} disabled={busy || unread === 0} onClick={markAll}>
                  Mark all as read
                </Button>
                <Button variant="ghost" size="sm" icon={Trash2} disabled={busy || !hasRead} onClick={clearRead}>
                  Clear read
                </Button>
              </div>
            </div>

            {problem && (
              <Alert variant="error" role="alert">
                {problem}
              </Alert>
            )}

            <ul className="notif-list">
              {state.items.map((item) => {
                const { title, body } = describeNotification(item);
                const Icon = ICONS[item.kind] ?? Bell;
                return (
                  <li key={item.id} className={item.read_at ? "notif" : "notif is-unread"}>
                    <span className="notif__icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <div className="notif__text">
                      <button type="button" className="notif__title" onClick={() => open(item)}>
                        {title}
                        {!item.read_at && <span className="visually-hidden"> (unread)</span>}
                      </button>
                      {body && <p className="notif__body">{body}</p>}
                      <time className="notif__time" dateTime={item.created_at}>
                        {timeAgo(item.created_at)}
                      </time>
                    </div>
                    <div className="notif__actions">
                      {!item.read_at && (
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => markOne(item)}>
                          Mark read
                          <span className="visually-hidden"> {title}</span>
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" icon={X} disabled={busy} onClick={() => remove(item)} aria-label={`Remove: ${title}`}>
                        <span className="visually-hidden">Remove</span>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {state.more && (
              <div>
                <Button variant="secondary" disabled={loadingMore} onClick={loadMore}>
                  {loadingMore ? "Loading…" : "Show older"}
                </Button>
              </div>
            )}
            <p className="aside-text">
              The newest 100 notifications are kept. <Link to="/my-reports">See my reports</Link>
            </p>
          </>
        )}
      </div>
    </>
  );
}
