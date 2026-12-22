import { House, CirclePlus, Activity, MapPinned, Info, LayoutDashboard, ShieldCheck, UserRound, ClipboardList, Bell, MessagesSquare, BarChart3 } from "lucide-react";

export const NAV_LINKS = [
  { href: "/", label: "Home", icon: House },
  { href: "/report", label: "Report Issue", icon: CirclePlus },
  { href: "/issues", label: "Track Status", icon: Activity },
  { href: "/map", label: "Map", icon: MapPinned },
  { href: "/stats", label: "Stats", icon: BarChart3 },
  { href: "/community", label: "Community", icon: MessagesSquare },
  { href: "/about", label: "About", icon: Info },
];

export function accountLinks({ isAdmin }) {
  return [
    { href: "/dashboard", label: "My dashboard", icon: LayoutDashboard },
    { href: "/my-reports", label: "My reports", icon: ClipboardList },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/profile", label: "My profile", icon: UserRound },
    ...(isAdmin ? [{ href: "/admin", label: "Admin dashboard", icon: ShieldCheck }] : []),
  ];
}

export function isActive(pathname, href) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
