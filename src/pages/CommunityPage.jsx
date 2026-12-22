import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CirclePlus, PenSquare, RefreshCw, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { DIVISIONS } from "@/data/divisions";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { fetchMessages, fetchMutedCount, unmuteAll } from "@/lib/community";
import {
  COMMUNITY_CATEGORIES,
  PAGE_SIZE,
  SORTS,
  categoryById,
  cleanTags,
  divisionById,
  insertInsertedMessage,
  postPermission,
} from "@/lib/communityHelpers";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";
import MessageCard from "@/components/community/MessageCard";
import NewPostModal from "@/components/community/NewPostModal";
import usePageTitle from "@/hooks/usePageTitle";

export default function CommunityPage() {
  usePageTitle("Community");
  const { user, profile, isAdmin } = useAuth();
  const permission = postPermission({ signedIn: Boolean(user), blocked: Boolean(profile?.is_blocked) });
  const [params, setParams] = useSearchParams();
  const tags = cleanTags({ division: params.get("division"), category: params.get("category") });
  const sort = params.get("sort") === "top" ? "top" : "new";
  const [state, setState] = useState({ loading: true, error: false, items: [], more: false, loadingMore: false });
  const request = useRef(0);
  const [composing, setComposing] = useState(false);
  const [muted, setMuted] = useState(0);

  const updateParams = useCallback(
    (changes) => {
      const next = new URLSearchParams(params);
      Object.entries(changes).forEach(([key, value]) => {
        if (value) next.set(key, value);
        else next.delete(key);
      });
      setParams(next, { replace: true });
    },
    [params, setParams]
  );

  const load = useCallback(
    async (offset = 0) => {
      const id = ++request.current;
      setState((current) => ({ ...current, loading: offset === 0, loadingMore: offset > 0, error: false }));
      try {
        const { messages, error } = await fetchMessages({ division: tags.division, category: tags.category, sort, offset });
        if (id !== request.current) return;
        setState((current) => ({
          loading: false,
          loadingMore: false,
          error: Boolean(error),
          items: error
            ? current.items
            : offset === 0
              ? messages
              : [...current.items, ...messages.filter((m) => !current.items.some((x) => x.id === m.id))],
          more: !error && messages.length === PAGE_SIZE,
        }));
      } catch {
        if (id === request.current) setState((current) => ({ ...current, loading: false, loadingMore: false, error: true }));
      }
    },
    [tags.division, tags.category, sort]
  );

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setState({ loading: false, error: false, items: [], more: false, loadingMore: false });
      return;
    }
    load(0);
  }, [load, user?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user) {
      setMuted(0);
      return;
    }
    fetchMutedCount().then(({ count }) => setMuted(count)).catch(() => {});
  }, [user?.id]);

  async function clearMutes() {
    const { error } = await unmuteAll();
    if (!error) {
      setMuted(0);
      load(0);
    }
  }

  function onMuted() {
    setMuted((n) => n + 1);
    load(0);
  }

  function posted(message) {
    if (!message) return load(0);
    const matches = (!tags.division || message.division === tags.division) && (!tags.category || message.category === tags.category);
    if (matches) setState((current) => ({ ...current, items: insertInsertedMessage(current.items, message, sort) }));
  }

  function gone(id, refresh) {
    if (refresh) return load(0);
    setState((current) => ({ ...current, items: current.items.filter((m) => m.id !== id) }));
  }

  const hasFilter = Boolean(tags.division || tags.category);

  return (
    <>
      <PageHeader eyebrow="Community" title="Community" description="One place for everyone in Bangladesh. Post, reply, upvote and use tags to find your area or issue.">
        <div className="form-actions">
          <Button href="/report" icon={CirclePlus} size="sm">
            Report an issue
          </Button>
          <Button href="/issues" variant="secondary" size="sm">
            Browse reports
          </Button>
        </div>
      </PageHeader>
      <section className="container section community-room">
        {!isSupabaseConfigured && (
          <Alert variant="warning" title="The database is not connected">
            Add your Supabase keys to use the community.
          </Alert>
        )}

        {permission === "allowed" && (
          <div className="new-post-bar">
            <Button icon={PenSquare} onClick={() => setComposing(true)}>
              New post
            </Button>
            <span className="aside-text">Share a message, photo or video with everyone.</span>
          </div>
        )}
        {permission === "login" && (
          <Alert variant="info">
            <Link to="/login">Log in</Link> or <Link to="/register">create an account</Link> to post, like and reply.
          </Alert>
        )}
        {permission === "blocked" && (
          <Alert variant="warning" role="status">
            Your account is restricted, so you can read but not post.
          </Alert>
        )}

        <div className="community-filters">
          <label className="composer__tag">
            <span>Division tag</span>
            <select className="select" value={tags.division} onChange={(event) => updateParams({ division: event.target.value })}>
              <option value="">All divisions</option>
              {DIVISIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="composer__tag">
            <span>Issue tag</span>
            <select className="select" value={tags.category} onChange={(event) => updateParams({ category: event.target.value })}>
              <option value="">All issues</option>
              {COMMUNITY_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="community-toolbar">
          <div className="segmented" role="group" aria-label="Sort messages">
            {SORTS.map((s) => (
              <button key={s.id} type="button" className="segmented__btn" aria-pressed={sort === s.id} onClick={() => updateParams({ sort: s.id === "new" ? "" : s.id })}>
                {s.label}
              </button>
            ))}
          </div>
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={() => load(0)} disabled={state.loading}>
            Refresh
          </Button>
        </div>

        {hasFilter && (
          <div className="community-active">
            <span className="aside-text">Showing:</span>
            {tags.division && <span className="tag tag--division">#{divisionById(tags.division).name}</span>}
            {tags.category && <span className="tag tag--category">#{categoryById(tags.category).label}</span>}
            <Button variant="ghost" size="sm" icon={X} onClick={() => updateParams({ division: "", category: "" })}>
              Clear tags
            </Button>
          </div>
        )}

        {muted > 0 && (
          <p className="aside-text" role="status">
            You have muted {muted} {muted === 1 ? "person" : "people"}. <button type="button" className="message__link" onClick={clearMutes}>Unmute all</button>
          </p>
        )}
        {state.error && (
          <Alert variant="error" role="alert">
            Messages could not be loaded. Check your connection and press Refresh.
          </Alert>
        )}
        {state.loading ? (
          <p className="aside-text" role="status">
            Loading messages…
          </p>
        ) : state.items.length === 0 && !state.error ? (
          <p className="community-empty">{hasFilter ? "No messages with these tags yet." : "No messages yet. Be the first to say hello."}</p>
        ) : (
          <div className="message-list">
            {state.items.map((m) => (
              <MessageCard key={m.id} message={m} permission={permission} isAdmin={isAdmin} onGone={gone} onTag={updateParams} onMuted={onMuted} />
            ))}
          </div>
        )}
        {state.more && (
          <div className="form-actions">
            <Button variant="secondary" onClick={() => load(state.items.length)} disabled={state.loadingMore}>
              {state.loadingMore ? "Loading…" : "Load more"}
            </Button>
          </div>
        )}
      </section>
      <NewPostModal
        open={composing}
        onClose={() => setComposing(false)}
        onPosted={posted}
        userId={user?.id ?? ""}
        isAdmin={isAdmin}
        defaultDivision={tags.division}
        defaultCategory={tags.category}
      />
    </>
  );
}
