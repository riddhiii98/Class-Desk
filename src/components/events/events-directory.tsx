"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  isSameMonth,
  isSameDay,
} from "date-fns";
import { CalendarDays, CheckSquare, List, MapPin, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import type { EventHealthStatus } from "@/lib/services/event-health";

export interface EventListItem {
  id: string;
  title: string;
  category: string;
  startsAt: string;
  venue: string | null;
  status: string;
  organizerName: string;
  teamNames: string[];
  totalTasks: number;
  completedTasks: number;
  completionPercentage: number;
  healthStatus: EventHealthStatus;
}

export function EventsDirectory({
  events,
  canCreate,
}: {
  events: EventListItem[];
  canCreate: boolean;
}) {
  const router = useRouter();
  const [view, setView] = React.useState<"list" | "calendar">("list");
  const [monthAnchor, setMonthAnchor] = React.useState(() => new Date());

  const monthStart = startOfMonth(monthAnchor);
  const gridStart = startOfWeek(monthStart);
  const gridEnd = endOfWeek(endOfMonth(monthStart));

  const days: Date[] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border bg-card p-1">
          <button
            type="button"
            onClick={() => setView("list")}
            className={
              view === "list"
                ? "inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                : "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            }
          >
            <List className="h-3.5 w-3.5" />
            List View
          </button>
          <button
            type="button"
            onClick={() => setView("calendar")}
            className={
              view === "calendar"
                ? "inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                : "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            }
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Calendar View
          </button>
        </div>

        {canCreate ? (
          <Link href="/events/new" className={buttonVariants({ size: "sm" })}>
            <Plus className="h-4 w-4" />
            Create Event
          </Link>
        ) : null}
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No events created yet"
          description="Schedule your club's workshops, fests, or meetings to coordinate teams, checklists, and deadlines."
          action={
            canCreate ? (
              <Link href="/events/new" className={buttonVariants({ size: "sm" })}>
                <Plus className="h-4 w-4" />
                Create First Event
              </Link>
            ) : undefined
          }
        />
      ) : view === "list" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((ev) => (
            <Card
              key={ev.id}
              className="transition-shadow hover:shadow-sm"
            >
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Badge variant="outline">{ev.category}</Badge>
                    <CardTitle className="mt-2 text-lg">
                      <Link
                        href={`/events/${ev.id}`}
                        className="hover:text-primary"
                      >
                        {ev.title}
                      </Link>
                    </CardTitle>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge value={ev.status} />
                    <StatusBadge value={ev.healthStatus} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {format(new Date(ev.startsAt), "PPp")}
                  </span>
                  {ev.venue ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {ev.venue}
                    </span>
                  ) : null}
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CheckSquare className="h-3.5 w-3.5" />
                      {ev.completedTasks} / {ev.totalTasks} tasks
                    </span>
                    <span className="font-semibold text-foreground">
                      {ev.completionPercentage}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${ev.completionPercentage}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-muted-foreground">
                    Organizer: <strong className="text-foreground">{ev.organizerName}</strong>
                  </span>
                  <Link
                    href={`/events/${ev.id}`}
                    className="font-semibold text-primary hover:underline"
                  >
                    Open Details →
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{format(monthAnchor, "MMMM yyyy")}</CardTitle>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setMonthAnchor(
                    (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)
                  )
                }
              >
                Prev
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMonthAnchor(new Date())}
              >
                Today
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setMonthAnchor(
                    (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                  )
                }
              >
                Next
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map((day) => {
                const dayEvents = events.filter((ev) =>
                  isSameDay(new Date(ev.startsAt), day)
                );
                const inMonth = isSameMonth(day, monthAnchor);
                return (
                  <div
                    key={day.toISOString()}
                    className={
                      inMonth
                        ? "min-h-24 rounded-lg border border-border bg-card p-1.5 text-xs"
                        : "min-h-24 rounded-lg border border-border/50 bg-muted/30 p-1.5 text-xs text-muted-foreground"
                    }
                  >
                    <div className="mb-1 text-right font-medium">
                      {format(day, "d")}
                    </div>
                    <div className="space-y-1">
                      {dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => router.push(`/events/${ev.id}`)}
                          className="block w-full truncate rounded bg-primary/10 px-1.5 py-0.5 text-left text-[11px] font-medium text-primary hover:bg-primary/20"
                        >
                          {ev.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
