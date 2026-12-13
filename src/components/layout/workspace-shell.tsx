"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Plus,
  Settings,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { switchActiveClubAction } from "@/actions/club";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  SIDEBAR_NAV_ITEMS,
  type NavItem,
} from "@/lib/constants/navigation";
import type { ClubRole } from "@/lib/constants/roles";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<NavItem["iconName"], typeof LayoutDashboard> = {
  LayoutDashboard,
  CalendarDays,
  CheckSquare,
  CalendarRange,
  Users,
  AlertTriangle,
  Megaphone,
  FileBarChart2,
  Sparkles,
  Settings,
};

export interface WorkspaceClubOption {
  id: string;
  name: string;
  role: ClubRole;
  termLabel: string;
}

interface WorkspaceShellProps {
  userName: string;
  userEmail: string;
  activeClub: WorkspaceClubOption | null;
  clubs: WorkspaceClubOption[];
  unreadNotifications: number;
  children: React.ReactNode;
}

export function WorkspaceShell({
  userName,
  userEmail,
  activeClub,
  clubs,
  unreadNotifications,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileDrawerPath, setMobileDrawerPath] = React.useState<string | null>(
    null
  );
  const [switchingClub, setSwitchingClub] = React.useState(false);
  const mobileOpen = mobileDrawerPath === pathname;

  function setMobileOpen(open: boolean) {
    setMobileDrawerPath(open ? pathname : null);
  }

  const canCreateNewClub = clubs.some((c) => c.role === "team_lead");

  async function handleClubSwitch(clubId: string) {
    if (!clubId || clubId === activeClub?.id) return;
    setSwitchingClub(true);
    await switchActiveClubAction(clubId);
    setSwitchingClub(false);
    router.refresh();
  }

  function isActivePath(href: string): boolean {
    if (href === "/settings/profile") {
      return pathname.startsWith("/settings") || pathname.startsWith("/members");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-border px-4">
        <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-xs">
            <Layers className="h-5 w-5" />
          </div>
          {!collapsed ? (
            <div className="min-w-0">
              <span className="block truncate text-sm font-bold text-foreground">
                ClubDesk.com
              </span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {activeClub?.termLabel ?? "Workspace"}
              </span>
            </div>
          ) : null}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-muted hover:text-foreground lg:inline-flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted lg:hidden"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Club Selector */}
      {!collapsed ? (
        <div className="border-b border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Active Club
            </span>
            {canCreateNewClub ? (
              <Link
                href="/onboarding"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
              >
                <Plus className="h-3 w-3" />
                New
              </Link>
            ) : null}
          </div>
          {clubs.length > 0 ? (
            <Select
              aria-label="Select active club"
              className="mt-1.5 h-9 text-xs font-medium"
              value={activeClub?.id ?? ""}
              disabled={switchingClub}
              onChange={(e) => handleClubSwitch(e.target.value)}
            >
              {clubs.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name}
                </option>
              ))}
            </Select>
          ) : canCreateNewClub ? (
            <Link
              href="/onboarding"
              className={cn(
                buttonVariants({ size: "sm", variant: "outline" }),
                "mt-1.5 w-full justify-start"
              )}
            >
              <Plus className="h-3.5 w-3.5" />
              Create Club Workspace
            </Link>
          ) : (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              No club assigned yet.
            </p>
          )}
        </div>
      ) : null}

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-2.5" aria-label="Workspace">
        {SIDEBAR_NAV_ITEMS.map((item) => {
          const Icon = ICON_MAP[item.iconName];
          const active = isActivePath(item.href);
          return (
            <Link
              key={item.id}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                collapsed && "justify-center px-2"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>

      {/* Footer User Card */}
      <div className="border-t border-border p-3">
        <div
          className={cn(
            "flex items-center gap-2.5",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/settings/profile"
            className="flex min-w-0 items-center gap-2.5 hover:opacity-90"
          >
            <Avatar name={userName} size="sm" />
            {!collapsed ? (
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">
                  {userName}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {userEmail}
                </p>
              </div>
            ) : null}
          </Link>
          {!collapsed ? (
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4 text-muted-foreground" />
              </Button>
            </form>
          ) : null}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-foreground/30 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 border-r border-border bg-card shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border bg-card transition-all duration-200 lg:block",
          collapsed ? "w-18" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-card/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground hover:bg-muted lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-foreground">
                  {activeClub?.name ?? "Club Desk Workspace"}
                </span>
                {activeClub ? <StatusBadge value={activeClub.role} /> : null}
              </div>
              <p className="hidden text-xs text-muted-foreground sm:block">
                Centralized workspace for club events, tasks, and blockers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/members"
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "hidden sm:inline-flex",
              })}
            >
              <Users className="h-3.5 w-3.5" />
              Directory
            </Link>
            <Link
              href="/notifications"
              aria-label="Notifications"
              className={cn(
                buttonVariants({ variant: "outline", size: "icon" }),
                "relative"
              )}
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              ) : null}
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
