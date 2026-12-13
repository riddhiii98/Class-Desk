"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { Bell, Check, CheckCheck, Loader2, SlidersHorizontal } from "lucide-react";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  updateNotificationPreferencesAction,
} from "@/actions/notifications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { NotificationPreferences } from "@/lib/validation/productivity";

export interface NotificationItemView {
  id: string;
  type: string;
  title: string;
  message: string;
  entityType: string | null;
  entityId: string | null;
  isRead: boolean;
  createdAt: string;
}

function resolveNotificationHref(
  entityType: string | null,
  entityId: string | null
): string | null {
  if (!entityType) return null;
  if (entityType === "task" && entityId) return `/tasks/${entityId}`;
  if (entityType === "event" && entityId) return `/events/${entityId}`;
  if (entityType === "blocker") return "/blockers";
  if (entityType === "announcement") return "/announcements";
  return null;
}

export function NotificationsWorkspace({
  notifications,
  initialPreferences,
  canEdit,
}: {
  notifications: NotificationItemView[];
  initialPreferences: NotificationPreferences;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<"unread" | "all">("all");
  const [prefs, setPrefs] = React.useState(initialPreferences);
  const [savingPrefs, setSavingPrefs] = React.useState(false);
  const [prefSavedMsg, setPrefSavedMsg] = React.useState<string | null>(null);

  const visible = React.useMemo(() => {
    if (filter === "unread") return notifications.filter((n) => !n.isRead);
    return notifications;
  }, [notifications, filter]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  async function markOne(id: string) {
    await markNotificationReadAction(id);
    router.refresh();
  }

  async function markAll() {
    await markAllNotificationsReadAction();
    router.refresh();
  }

  async function savePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefSavedMsg(null);
    const res = await updateNotificationPreferencesAction(prefs);
    setSavingPrefs(false);
    setPrefSavedMsg(res.message);
    if (res.ok) router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Notification Inbox */}
      <div className="space-y-4 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={
                filter === "all"
                  ? "rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  : "rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              }
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={
                filter === "unread"
                  ? "rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  : "rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              }
            >
              Unread ({unreadCount})
            </button>
          </div>

          {canEdit && unreadCount > 0 ? (
            <Button type="button" variant="outline" size="sm" onClick={markAll}>
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </Button>
          ) : null}
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={
              filter === "unread"
                ? "You're all caught up"
                : "No notifications yet"
            }
            description="Task assignments, deadline reminders, blocker updates, and announcements will appear here."
          />
        ) : (
          <div className="space-y-2.5">
            {visible.map((n) => {
              const targetHref = resolveNotificationHref(n.entityType, n.entityId);
              return (
                <Card
                  key={n.id}
                  className={
                    !n.isRead ? "border-primary/40 bg-primary/5" : undefined
                  }
                >
                  <CardContent className="flex items-start justify-between gap-4 p-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {n.title}
                        </span>
                        {!n.isRead ? <Badge variant="default">Unread</Badge> : null}
                      </div>
                      <p className="text-xs text-muted-foreground">{n.message}</p>
                      <div className="flex items-center gap-3 pt-1 text-[11px] text-muted-foreground">
                        <span>
                          {formatDistanceToNow(new Date(n.createdAt), {
                            addSuffix: true,
                          })}
                        </span>
                        {targetHref ? (
                          <Link
                            href={targetHref}
                            className="font-semibold text-primary hover:underline"
                          >
                            Open Details →
                          </Link>
                        ) : null}
                      </div>
                    </div>

                    {canEdit && !n.isRead ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => markOne(n.id)}
                      >
                        <Check className="h-4 w-4" />
                        Read
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Configurable Reminder Preferences */}
      <div className="lg:col-span-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <SlidersHorizontal className="h-4 w-4 text-primary" />
              Reminder Settings
            </CardTitle>
            <CardDescription>
              Choose which deduplicated alerts you receive in-app.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={savePreferences} className="space-y-3 text-sm">
              {(
                [
                  {
                    key: "task_assigned",
                    label: "New task assignments",
                  },
                  {
                    key: "deadline_reminder",
                    label: "Approaching & overdue deadlines",
                  },
                  {
                    key: "blocker_updates",
                    label: "Blocker reports & resolutions",
                  },
                  {
                    key: "announcements",
                    label: "Club announcements",
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between rounded-lg border border-border p-3 text-xs font-medium"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={prefs[item.key]}
                    onChange={(e) =>
                      setPrefs((prev) => ({
                        ...prev,
                        [item.key]: e.target.checked,
                      }))
                    }
                  />
                </label>
              ))}

              {prefSavedMsg ? (
                <p className="text-xs text-success">{prefSavedMsg}</p>
              ) : null}

              {canEdit ? (
                <Button type="submit" size="sm" className="w-full" disabled={savingPrefs}>
                  {savingPrefs ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Preferences"
                  )}
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Read-only mode: only Club Admins or Team Leaders can modify
                  settings.
                </p>
              )}
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
