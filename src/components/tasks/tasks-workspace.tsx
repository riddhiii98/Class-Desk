"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  AlertCircle,
  CalendarClock,
  CheckSquare,
  Kanban,
  List,
  Loader2,
  Plus,
  Search,
  User,
} from "lucide-react";
import { createTaskAction, updateTaskStatusAction } from "@/actions/tasks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import type { ClubMemberOption } from "@/lib/queries/club-data";
import type { TaskPriority, TaskStatus } from "@/lib/supabase/types";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/validation/workspace";

export interface TaskItemView {
  id: string;
  title: string;
  description: string | null;
  eventId: string | null;
  eventTitle: string | null;
  teamId: string | null;
  teamName: string | null;
  assigneeId: string | null;
  assigneeName: string;
  priority: TaskPriority;
  status: TaskStatus;
  startDate: string | null;
  dueDate: string | null;
  updatedAt: string;
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: "pending", label: "Pending" },
  { status: "in_progress", label: "In Progress" },
  { status: "blocked", label: "Blocked" },
  { status: "completed", label: "Completed" },
];

export function TasksWorkspace({
  tasks,
  events,
  teams,
  members,
  canAssign,
  currentMemberId,
  initialEventId = "",
  nowIso,
}: {
  tasks: TaskItemView[];
  events: { id: string; title: string }[];
  teams: { id: string; name: string }[];
  members: ClubMemberOption[];
  canAssign: boolean;
  currentMemberId: string;
  initialEventId?: string;
  nowIso: string;
}) {
  const router = useRouter();
  const [view, setView] = React.useState<"kanban" | "list">("kanban");
  const [showCreate, setShowCreate] = React.useState(false);

  // Filters & sorting
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [priorityFilter, setPriorityFilter] = React.useState("all");
  const [eventFilter, setEventFilter] = React.useState(initialEventId || "all");
  const [assigneeFilter, setAssigneeFilter] = React.useState("all");
  const [overdueOnly, setOverdueOnly] = React.useState(false);
  const [sortBy, setSortBy] = React.useState<"due" | "priority" | "updated">("due");

  // Create form state
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [eventId, setEventId] = React.useState(initialEventId);
  const [teamId, setTeamId] = React.useState("");
  const [assigneeId, setAssigneeId] = React.useState("");
  const [priority, setPriority] = React.useState<TaskPriority>("medium");
  const [startDate, setStartDate] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const nowMs = React.useMemo(() => new Date(nowIso).getTime(), [nowIso]);

  const filteredTasks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (q && !t.title.toLowerCase().includes(q) && !(t.description ?? "").toLowerCase().includes(q)) {
          return false;
        }
        if (statusFilter !== "all" && t.status !== statusFilter) return false;
        if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
        if (eventFilter !== "all" && t.eventId !== eventFilter) return false;
        if (assigneeFilter !== "all" && t.assigneeId !== assigneeFilter) return false;
        if (overdueOnly) {
          if (t.status === "completed" || !t.dueDate) return false;
          if (new Date(t.dueDate).getTime() >= nowMs) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "priority") {
          return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        }
        if (sortBy === "updated") {
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        }
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      });
  }, [
    tasks,
    search,
    statusFilter,
    priorityFilter,
    eventFilter,
    assigneeFilter,
    overdueOnly,
    sortBy,
    nowMs,
  ]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    const res = await createTaskAction({
      title,
      description,
      eventId,
      teamId,
      assigneeId,
      priority,
      status: "pending",
      startDate,
      dueDate,
    });
    setCreating(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setTitle("");
    setDescription("");
    setShowCreate(false);
    router.refresh();
  }

  async function handleQuickStatus(taskId: string, nextStatus: TaskStatus) {
    await updateTaskStatusAction(taskId, nextStatus);
    router.refresh();
  }

  function isOverdue(task: TaskItemView): boolean {
    return (
      task.status !== "completed" &&
      Boolean(task.dueDate) &&
      new Date(task.dueDate as string).getTime() < nowMs
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border bg-card p-1">
          <button
            type="button"
            onClick={() => setView("kanban")}
            className={
              view === "kanban"
                ? "inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                : "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            }
          >
            <Kanban className="h-3.5 w-3.5" />
            Kanban Board
          </button>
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
        </div>

        {canAssign ? (
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showCreate ? "Close Form" : "New Task"}
          </Button>
        ) : null}
      </div>

      {/* Create Task Panel */}
      {showCreate && canAssign ? (
        <Card>
          <CardHeader>
            <CardTitle>Assign New Task</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              {error ? (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="task-title">Task Title</Label>
                  <Input
                    id="task-title"
                    required
                    placeholder="e.g., Book projector & lapel microphones"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="task-priority">Priority</Label>
                  <Select
                    id="task-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p.charAt(0).toUpperCase() + p.slice(1)}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-desc">Description</Label>
                <Textarea
                  id="task-desc"
                  placeholder="Clarify acceptance details, contacts, or venue notes..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="task-assignee">Owner</Label>
                  <Select
                    id="task-assignee"
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="task-event">Event</Label>
                  <Select
                    id="task-event"
                    value={eventId}
                    onChange={(e) => setEventId(e.target.value)}
                  >
                    <option value="">General Club Task</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="task-team">Team</Label>
                  <Select
                    id="task-team"
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                  >
                    <option value="">No specific team</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="task-start">Start Date (optional)</Label>
                  <Input
                    id="task-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="task-due">Due Date &amp; Time (optional)</Label>
                  <Input
                    id="task-due"
                    type="datetime-local"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" disabled={creating}>
                {creating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Task"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Search, Filters & Sort */}
      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search tasks"
              placeholder="Search tasks..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace("_", " ")}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="all">All Priorities</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by event"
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
            aria-label="Sort tasks"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "due" | "priority" | "updated")
            }
          >
            <option value="due">Sort: Earliest Due</option>
            <option value="priority">Sort: Highest Priority</option>
            <option value="updated">Sort: Recently Updated</option>
          </Select>

          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-6">
            <Select
              aria-label="Filter by owner"
              className="w-48"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
            >
              <option value="all">All Owners</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </Select>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => setOverdueOnly(e.target.checked)}
              />
              Overdue only
            </label>
          </div>
        </CardContent>
      </Card>

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No matching tasks"
          description="Try clearing your filters or create a new task to assign work to club members."
        />
      ) : view === "kanban" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.status);
            return (
              <div
                key={col.status}
                className="flex flex-col rounded-xl border border-border bg-muted/40 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                    {col.label}
                  </span>
                  <Badge variant="muted">{colTasks.length}</Badge>
                </div>

                <div className="space-y-3">
                  {colTasks.map((task) => {
                    const overdue = isOverdue(task);
                    const canChangeStatus =
                      canAssign || task.assigneeId === currentMemberId;
                    return (
                      <Card key={task.id} className="p-3.5 shadow-2xs">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/tasks/${task.id}`}
                            className="text-sm font-semibold text-foreground hover:text-primary"
                          >
                            {task.title}
                          </Link>
                          <StatusBadge value={task.priority} />
                        </div>

                        {task.eventTitle ? (
                          <p className="mt-1 text-[11px] font-medium text-secondary">
                            {task.eventTitle}
                          </p>
                        ) : null}

                        <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                          <p className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5" />
                            <span>{task.assigneeName}</span>
                          </p>
                          <p
                            className={
                              overdue
                                ? "flex items-center gap-1.5 font-semibold text-destructive"
                                : "flex items-center gap-1.5"
                            }
                          >
                            <CalendarClock className="h-3.5 w-3.5" />
                            <span>
                              {task.dueDate
                                ? `${format(new Date(task.dueDate), "PP")}${overdue ? " (Overdue)" : ""}`
                                : "No deadline"}
                            </span>
                          </p>
                        </div>

                        {canChangeStatus ? (
                          <Select
                            aria-label={`Change status for ${task.title}`}
                            className="mt-3 h-8 text-xs"
                            value={task.status}
                            onChange={(e) =>
                              handleQuickStatus(
                                task.id,
                                e.target.value as TaskStatus
                              )
                            }
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s.replace("_", " ")}
                              </option>
                            ))}
                          </Select>
                        ) : null}
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Event / Team</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Deadline</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredTasks.map((task) => {
                const overdue = isOverdue(task);
                const canChangeStatus =
                  canAssign || task.assigneeId === currentMemberId;
                return (
                  <tr key={task.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link
                        href={`/tasks/${task.id}`}
                        className="font-semibold text-foreground hover:text-primary"
                      >
                        {task.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-foreground">
                      {task.assigneeName}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {[task.eventTitle, task.teamName].filter(Boolean).join(" · ") ||
                        "—"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={task.priority} />
                    </td>
                    <td
                      className={
                        overdue
                          ? "px-4 py-3 text-xs font-semibold text-destructive"
                          : "px-4 py-3 text-xs text-muted-foreground"
                      }
                    >
                      {task.dueDate
                        ? `${format(new Date(task.dueDate), "PP")}${overdue ? " (Overdue)" : ""}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {canChangeStatus ? (
                        <Select
                          aria-label={`Status for ${task.title}`}
                          className="h-8 w-36 text-xs"
                          value={task.status}
                          onChange={(e) =>
                            handleQuickStatus(task.id, e.target.value as TaskStatus)
                          }
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s.replace("_", " ")}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <StatusBadge value={task.status} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
