export interface NavItem {
  id: string;
  label: string;
  href: string;
  iconName:
    | "LayoutDashboard"
    | "CalendarDays"
    | "CheckSquare"
    | "CalendarRange"
    | "Users"
    | "AlertTriangle"
    | "Megaphone"
    | "FileBarChart2"
    | "Sparkles"
    | "Settings";
}

export const SIDEBAR_NAV_ITEMS: readonly NavItem[] = [
  { id: "dashboard", label: "Dashboard", href: "/dashboard", iconName: "LayoutDashboard" },
  { id: "events", label: "Events", href: "/events", iconName: "CalendarDays" },
  { id: "tasks", label: "Tasks", href: "/tasks", iconName: "CheckSquare" },
  { id: "calendar", label: "Calendar", href: "/calendar", iconName: "CalendarRange" },
  { id: "teams", label: "Teams", href: "/teams", iconName: "Users" },
  { id: "blockers", label: "Blockers", href: "/blockers", iconName: "AlertTriangle" },
  { id: "announcements", label: "Announcements", href: "/announcements", iconName: "Megaphone" },
  { id: "reports", label: "Reports", href: "/reports", iconName: "FileBarChart2" },
  { id: "ai", label: "AI Assistant", href: "/ai", iconName: "Sparkles" },
  { id: "settings", label: "Settings", href: "/settings/profile", iconName: "Settings" },
] as const;
