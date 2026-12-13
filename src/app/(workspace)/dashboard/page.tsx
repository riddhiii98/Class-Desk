import Link from "next/link";
import { redirect } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Clock,
  Plus,
} from "lucide-react";
import {
  DashboardCharts,
  type EventProgressDatum,
  type TaskDistributionDatum,
} from "@/components/dashboard/dashboard-charts";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { getAuthContext } from "@/lib/auth/session";
import { canModifyFeatures, ROLE_LABELS } from "@/lib/constants/roles";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const clubId = auth.activeClub.id;
  const nowIso = new Date().toISOString();

  const [
    { data: events },
    { data: tasks },
    { data: blockers },
    { data: activities },
  ] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, starts_at, venue, status")
      .eq("club_id", clubId)
      .order("starts_at", { ascending: true }),
    supabase
      .from("tasks")
      .select("id, title, event_id, assignee_id, priority, status, due_date")
      .eq("club_id", clubId)
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("blockers")
      .select("id, title, urgency, status, created_at")
      .eq("club_id", clubId)
      .neq("status", "resolved")
      .order("created_at", { ascending: false }),
    supabase
      .from("activity_logs")
      .select("id, summary, action, created_at")
      .eq("club_id", clubId)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const eventList = events ?? [];
  const taskList = tasks ?? [];
  const blockerList = blockers ?? [];
  const activityList = activities ?? [];

  const totalEvents = eventList.length;
  const activeEvents = eventList.filter((e) => e.status === "active").length;
  const upcomingEvents = eventList.filter(
    (e) => e.starts_at >= nowIso && e.status !== "cancelled"
  ).length;

  const totalTasks = taskList.length;
  const completedTasks = taskList.filter((t) => t.status === "completed").length;
  const pendingTasks = taskList.filter((t) => t.status !== "completed").length;
  const overdueTasks = taskList.filter(
    (t) =>
      t.status !== "completed" &&
      Boolean(t.due_date) &&
      (t.due_date ?? "") < nowIso
  );

  const upcomingDeadlines = taskList
    .filter((t) => t.status !== "completed" && Boolean(t.due_date))
    .slice(0, 5);

  const taskDistribution: TaskDistributionDatum[] = [
    {
      name: "Pending",
      count: taskList.filter((t) => t.status === "pending").length,
      fill: "#64748B",
    },
    {
      name: "In Progress",
      count: taskList.filter((t) => t.status === "in_progress").length,
      fill: "#2563EB",
    },
    {
      name: "Blocked",
      count: taskList.filter((t) => t.status === "blocked").length,
      fill: "#DC2626",
    },
    {
      name: "Completed",
      count: completedTasks,
      fill: "#16A34A",
    },
  ];

  const eventProgressData: EventProgressDatum[] = eventList
    .slice(0, 6)
    .map((ev) => {
      const evTasks = taskList.filter((t) => t.event_id === ev.id);
      const evDone = evTasks.filter((t) => t.status === "completed").length;
      const pct =
        evTasks.length > 0 ? Math.round((evDone / evTasks.length) * 100) : 0;
      return {
        name: ev.title.length > 16 ? `${ev.title.slice(0, 14)}…` : ev.title,
        completion: pct,
        totalTasks: evTasks.length,
      };
    });

  const displayName =
    auth.profile?.full_name || auth.user.email?.split("@")[0] || "Member";
  const canEdit = canModifyFeatures(auth.activeMembership.role);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-gradient-to-r from-primary/10 via-card to-secondary/10 p-6 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Welcome back, {displayName}
            </h1>
            <StatusBadge value={auth.activeMembership.role} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {auth.activeClub.name} · {auth.activeClub.term_label} · Signed in as{" "}
            {ROLE_LABELS[auth.activeMembership.role]}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canEdit ? (
            <Link href="/events/new" className={buttonVariants({ size: "sm" })}>
              <Plus className="h-4 w-4" />
              Plan Event
            </Link>
          ) : (
            <Badge variant="muted">Read-Only Access</Badge>
          )}
          <Link
            href="/tasks"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            View Tasks
          </Link>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Club Events
            </CardTitle>
            <CalendarDays className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{totalEvents}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {activeEvents} active · {upcomingEvents} upcoming
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Tasks Progress
            </CardTitle>
            <CheckSquare className="h-4 w-4 text-secondary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {completedTasks} / {totalTasks}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {pendingTasks} open · {totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0}% done
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Overdue Tasks
            </CardTitle>
            <Clock className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {overdueTasks.length}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {overdueTasks.length > 0
                ? "Requires immediate owner follow-up"
                : "No overdue tasks"}
            </p>
          </CardContent>
        </Card>

        <Card
          className={
            blockerList.length > 0
              ? "border-destructive/40 bg-destructive/5"
              : undefined
          }
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Unresolved Blockers
            </CardTitle>
            <AlertTriangle
              className={
                blockerList.length > 0
                  ? "h-4 w-4 text-destructive"
                  : "h-4 w-4 text-success"
              }
            />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {blockerList.length}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {blockerList.length > 0
                ? "Needs team lead or secretary review"
                : "All blockers cleared"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Analytics Charts */}
      <DashboardCharts
        taskDistribution={taskDistribution}
        eventProgress={eventProgressData}
      />

      {/* Main Content Panels */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Event Progress & Upcoming Deadlines */}
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Event Progress Overview</CardTitle>
                <CardDescription>
                  Live task completion across scheduled club events
                </CardDescription>
              </div>
              <Link
                href="/events"
                className="text-xs font-medium text-primary hover:underline"
              >
                All Events
              </Link>
            </CardHeader>
            <CardContent>
              {eventList.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="No events scheduled yet"
                  description="Events created by Club Admins or Team Leaders will appear here with preparation checklists and deadlines."
                  action={
                    canEdit ? (
                      <Link
                        href="/events/new"
                        className={buttonVariants({ size: "sm" })}
                      >
                        <Plus className="h-4 w-4" />
                        Create First Event
                      </Link>
                    ) : undefined
                  }
                />
              ) : (
                <div className="space-y-4">
                  {eventList.slice(0, 5).map((ev) => {
                    const evTasks = taskList.filter((t) => t.event_id === ev.id);
                    const evDone = evTasks.filter(
                      (t) => t.status === "completed"
                    ).length;
                    const pct =
                      evTasks.length > 0
                        ? Math.round((evDone / evTasks.length) * 100)
                        : 0;
                    return (
                      <div
                        key={ev.id}
                        className="rounded-lg border border-border p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            href={`/events`}
                            className="font-semibold text-foreground hover:text-primary"
                          >
                            {ev.title}
                          </Link>
                          <StatusBadge value={ev.status} />
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          {evDone} of {evTasks.length} tasks completed ({pct}%)
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Upcoming Deadlines</CardTitle>
                <CardDescription>
                  Open tasks sorted by earliest due date
                </CardDescription>
              </div>
              <Link
                href="/tasks"
                className="text-xs font-medium text-primary hover:underline"
              >
                Open Board
              </Link>
            </CardHeader>
            <CardContent>
              {upcomingDeadlines.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No upcoming task deadlines found.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {upcomingDeadlines.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between rounded-lg border border-border p-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {task.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Due{" "}
                          {task.due_date
                            ? new Date(task.due_date).toLocaleDateString()
                            : "TBD"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge value={task.priority} />
                        <StatusBadge value={task.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Unresolved Blockers & Recent Activity */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Blocker Radar</CardTitle>
                <CardDescription>
                  Open escalations needing resolution
                </CardDescription>
              </div>
              <Link
                href="/blockers"
                className="text-xs font-medium text-primary hover:underline"
              >
                View All
              </Link>
            </CardHeader>
            <CardContent>
              {blockerList.length === 0 ? (
                <div className="flex items-center gap-3 rounded-lg border border-success/30 bg-success/5 p-4 text-sm text-foreground">
                  <CheckCircle2 className="h-5 w-5 text-success" />
                  <span>No unresolved blockers reported in {auth.activeClub.name}.</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {blockerList.slice(0, 5).map((b) => (
                    <div
                      key={b.id}
                      className="rounded-lg border border-destructive/30 bg-destructive/5 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-foreground">
                          {b.title}
                        </p>
                        <StatusBadge value={b.urgency} />
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                        <StatusBadge value={b.status} />
                        <span>
                          {formatDistanceToNow(new Date(b.created_at), {
                            addSuffix: true,
                          })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                Recent Activity
              </CardTitle>
              <CardDescription>
                Latest workspace milestones and updates
              </CardDescription>
            </CardHeader>
            <CardContent>
              {activityList.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  No activity logged yet.
                </p>
              ) : (
                <ul className="space-y-3">
                  {activityList.map((act) => (
                    <li
                      key={act.id}
                      className="flex items-start justify-between gap-3 border-b border-border pb-2.5 text-xs last:border-0 last:pb-0"
                    >
                      <span className="font-medium text-foreground">
                        {act.summary}
                      </span>
                      <Badge variant="muted" className="shrink-0">
                        {formatDistanceToNow(new Date(act.created_at), {
                          addSuffix: true,
                        })}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
