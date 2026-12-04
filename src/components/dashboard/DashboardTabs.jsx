import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import { badgeLabel } from "@/lib/notificationHelpers";

export default function DashboardTabs({ current }) {
  const { isAdmin } = useAuth();
  const { unread } = useNotifications();
  const tabs = [
    { href: "/dashboard", label: "Resident view" },
    { href: "/notifications", label: "Notifications", count: badgeLabel(unread) },
    ...(isAdmin ? [{ href: "/admin", label: "Admin view" }] : []),
  ];
  return (
    <nav className="tabs" aria-label="Dashboard views">
      {tabs.map((tab) => (
        <Link key={tab.href} to={tab.href} className="tabs__link" aria-current={tab.href === current ? "page" : undefined}>
          {tab.label}
          {tab.count && <span className="tab-count">{tab.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
