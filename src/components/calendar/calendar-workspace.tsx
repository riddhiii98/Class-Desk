"use client";

import * as React from "react";
import Link from "next/link";
import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { CalendarDays, CheckSquare, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";

export interface CalendarEventEntry {
  id: string;
  title: string;
  startsAt: string;
  venue: string | null;
  status: string;
}

export interface CalendarTaskEntry {
  id: string;
  title: string;
  dueDate: string;
  status: string;
  priority: string;
  eventId: string | null;
  teamId: string | null;
  assigneeId: string | null;
  assigneeName: string;
}

export function CalendarWorkspace({
  events,
  tasks,
  teams,
  currentMemberId,
  initialNowIso,
}: {
  events: CalendarEventEntry[];
  tasks: CalendarTaskEntry[];
  teams: { id: string; name: string }[];
  currentMemberId: string;
  initialNowIso: string;
}) {
  const [view, setView] = React.useState<"month" | "week">("month");
  const [anchor, setAnchor] = React.useState(() => new Date(initialNowIso));
  const [showEvents, setShowEvents] = React.useState(true);
  const [showTasks, setShowTasks] = React.useState(true);
  const [eventFilter, setEventFilter] = React.useState("all");
  const [teamFilter, setTeamFilter] = React.useState("all");
  const [myTasksOnly, setMyTasksOnly] = React.useState(false);

  const visibleEvents = React.useMemo(() => {
    if (!showEvents) return [];
    if (eventFilter === "all") return events;
    return events.filter((ev) => ev.id === eventFilter);
  }, [events, showEvents, eventFilter]);

  const visibleTasks = React.useMemo(() => {
    if (!showTasks) return [];
    return tasks.filter((t) => {
      if (eventFilter !== "all" && t.eventId !== eventFilter) return false;
      if (teamFilter !== "all" && t.teamId !== teamFilter) return false;
      if (myTasksOnly && t.assigneeId !== currentMemberId) return false;
      return true;
    });
  }, [tasks, showTasks, eventFilter, teamFilter, myTasksOnly, currentMemberId]);

  const days = React.useMemo(() => {
    const start =
      view === "month" ? startOfWeek(startOfMonth(anchor)) : startOfWeek(anchor);
    const end =
      view === "month" ? endOfWeek(endOfMonth(anchor)) : endOfWeek(anchor);
    const list: Date[] = [];
    let cursor = start;
    while (cursor <= end) {
      list.push(cursor);
      cursor = addDays(cursor, 1);
    }
    return list;
  }, [anchor, view]);

  const upcomingEvents = React.useMemo(
    () =>
      events
        .filter((e) => e.startsAt >= initialNowIso && e.status !== "cancelled")
        .slice(0, 6),
    [events, initialNowIso]
  );

  function shiftRange(direction: -1 | 1) {
    setAnchor((prev) =>
      view === "month"
        ? new Date(prev.getFullYear(), prev.getMonth() + direction, 1)
        : addDays(prev, direction * 7)
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-9">
        {/* Controls & Filters */}
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
            <div className="inline-flex rounded-lg border border-border bg-background p-1">
              <button
                type="button"
                onClick={() => setView("month")}
                className={
                  view === "month"
                    ? "rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                    : "rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                }
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setView("week")}
                className={
                  view === "week"
                    ? "rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                    : "rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                }
              >
                Weekly
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <label className="inline-flex items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={showEvents}
                  onChange={(e) => setShowEvents(e.target.checked)}
                />
                Events
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={showTasks}
                  onChange={(e) => setShowTasks(e.target.checked)}
                />
                Task Deadlines
              </label>
              <label className="inline-flex items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={myTasksOnly}
                  onChange={(e) => setMyTasksOnly(e.target.checked)}
                />
                My Tasks
              </label>

              <Select
                aria-label="Filter calendar by event"
                className="h-8 w-40 text-xs"
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
              >
                <option value="all">All Events</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </Select>

              <Select
                aria-label="Filter calendar by team"
                className="h-8 w-36 text-xs"
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
              >
                <option value="all">All Teams</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Calendar Grid */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>
              {view === "month"
                ? format(anchor, "MMMM yyyy")
                : `Week of ${format(startOfWeek(anchor), "MMM d, yyyy")}`}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => shiftRange(-1)}
              >
                Prev
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAnchor(new Date(initialNowIso))}
              >
                Today
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => shiftRange(1)}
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
                const dayEvents = visibleEvents.filter((ev) =>
                  isSameDay(new Date(ev.startsAt), day)
                );
                const dayTasks = visibleTasks.filter((t) =>
                  isSameDay(new Date(t.dueDate), day)
                );
                const inContext =
                  view === "week" || isSameMonth(day, anchor);

                return (
                  <div
                    key={day.toISOString()}
                    className={
                      inContext
                        ? view === "week"
                          ? "min-h-40 rounded-lg border border-border bg-card p-2 text-xs"
                          : "min-h-24 rounded-lg border border-border bg-card p-1.5 text-xs"
                        : "min-h-24 rounded-lg border border-border/50 bg-muted/30 p-1.5 text-xs text-muted-foreground"
                    }
                  >
                    <div className="mb-1 text-right font-medium">
                      {format(day, "d")}
                    </div>
                    <div className="space-y-1">
                      {dayEvents.map((ev) => (
                        <Link
                          key={ev.id}
                          href={`/events/${ev.id}`}
                          className="flex items-center gap-1 truncate rounded bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/25"
                        >
                          <CalendarDays className="h-3 w-3 shrink-0" />
                          <span className="truncate">{ev.title}</span>
                        </Link>
                      ))}
                      {dayTasks.map((tk) => (
                        <Link
                          key={tk.id}
                          href={`/tasks/${tk.id}`}
                          className={
                            tk.status === "completed"
                              ? "flex items-center gap-1 truncate rounded bg-success/10 px-1.5 py-0.5 text-[11px] text-success line-through"
                              : "flex items-center gap-1 truncate rounded bg-secondary/15 px-1.5 py-0.5 text-[11px] font-medium text-secondary hover:bg-secondary/25"
                          }
                        >
                          <CheckSquare className="h-3 w-3 shrink-0" />
                          <span className="truncate">{tk.title}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right Column: Upcoming Event List */}
      <div className="space-y-4 lg:col-span-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upcoming Events</CardTitle>
            <CardDescription>Next scheduled club milestones</CardDescription>
          </CardHeader>
          <CardContent>
            {upcomingEvents.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No upcoming events scheduled.
              </p>
            ) : (
              <div className="space-y-3">
                {upcomingEvents.map((ev) => (
                  <Link
                    key={ev.id}
                    href={`/events/${ev.id}`}
                    className="block rounded-lg border border-border p-3 text-xs hover:bg-muted/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {ev.title}
                      </span>
                      <StatusBadge value={ev.status} />
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      {format(new Date(ev.startsAt), "PPp")}
                    </p>
                    {ev.venue ? (
                      <p className="mt-0.5 flex items-center gap-1 text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        {ev.venue}
                      </p>
                    ) : null}
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-dashed">
          <CardContent className="p-4 text-xs text-muted-foreground">
            <Badge variant="muted" className="mb-2">
              Future Enhancement
            </Badge>
            <p>
              External Google Calendar two-way sync is planned for a future
              release and is not enabled yet.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
