import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, Search, Bell } from "lucide-react";
import Logo from "./Logo";
import Button from "../ui/Button";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { badgeLabel, unreadLabel } from "@/lib/notificationHelpers";
import LanguageToggle from "./LanguageToggle";
import ThemeToggle from "./ThemeToggle";
import { NAV_LINKS, accountLinks, isActive } from "./navigation";

function SearchForm({ className, idPrefix, onDone }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  function submit(event) {
    event.preventDefault();
    const text = query.trim();
    navigate(text ? `/issues?q=${encodeURIComponent(text)}` : "/issues");
    setQuery("");
    onDone?.();
  }

  return (
    <form className={className} role="search" onSubmit={submit}>
      <label className="visually-hidden" htmlFor={`${idPrefix}-search`}>
        Search reports by title or place
      </label>
      <Search size={17} aria-hidden="true" />
      <input
        id={`${idPrefix}-search`}
        type="search"
        placeholder="Search issues, places"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
    </form>
  );
}

export default function Navbar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { session, profile, isAdmin, signOut, initializing } = useAuth();
  const signedIn = Boolean(session);
  const { unread } = useNotifications();

  async function handleLogout() {
    await signOut();
    navigate("/", { replace: true });
  }
  const [openPath, setOpenPath] = useState(null);
  const menuOpen = openPath === pathname;

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpenPath(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  return (
    <header className="site-header">
      <div className="container site-header__bar">
        <Logo />

        <nav className="main-nav" aria-label="Main">
          <ul className="main-nav__list">
            {NAV_LINKS.map(({ href, label }) => (
              <li key={href}>
                <Link
                  to={href}
                  className="main-nav__link"
                  aria-current={isActive(pathname, href) ? "page" : undefined}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <SearchForm className="header-search" idPrefix="header" />

        <div className="header-actions">
          <><LanguageToggle /><ThemeToggle /></>
          {initializing ? null : signedIn ? (
            <>
              <Link to="/notifications" className="bell" aria-label={unreadLabel(unread)}>
                <Bell size={20} aria-hidden="true" />
                {unread > 0 && <span className="bell__count">{badgeLabel(unread)}</span>}
              </Link>
              <Button href={isAdmin ? "/admin" : "/dashboard"} size="sm">
                {isAdmin ? "Admin" : "Dashboard"}
              </Button>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Log out
              </Button>
            </>
          ) : (
            <>
              <Button href="/login" variant="outline" size="sm">
                Login
              </Button>
              <Button href="/register" size="sm">
                Sign Up
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setOpenPath(menuOpen ? null : pathname)}
        >
          {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </div>

      {menuOpen && (
        <div className="mobile-menu" id="mobile-menu">
          <nav className="container" aria-label="Mobile">
            <SearchForm className="header-search header-search--menu" idPrefix="menu" onDone={() => setOpenPath(null)} />
            <ul className="mobile-menu__list">
              {[...NAV_LINKS, ...(signedIn ? accountLinks({ isAdmin }) : [])].map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    to={href}
                    className="mobile-menu__link"
                    aria-current={isActive(pathname, href) ? "page" : undefined}
                  >
                    <Icon size={20} aria-hidden="true" />
                    {label}
                    {href === "/notifications" && unread > 0 && <span className="tab-count">{badgeLabel(unread)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mobile-menu__actions">
              <><LanguageToggle /><ThemeToggle /></>
              {signedIn ? (
                <>
                  {profile?.full_name && <p className="aside-text">Signed in as {profile.full_name}</p>}
                  <Button variant="outline" onClick={handleLogout}>
                    Log out
                  </Button>
                </>
              ) : (
                <>
                  <Button href="/login" variant="outline">
                    Login
                  </Button>
                  <Button href="/register">Sign Up</Button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
