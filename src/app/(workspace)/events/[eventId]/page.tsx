import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { format } from "date-fns";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Edit3,
  MapPin,
  Users,
} from "lucide-react";
import {
  DeleteEventButton,
  EventChecklist,
} from "@/components/events/event-detail-controls";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/constants/roles";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { computeEventHealth } from "@/lib/services/event-health";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const clubId = auth.activeClub.id;
  const [
    { data: event },
    members,
    { data: tasks },
    { data: blockers },
    { data: eventTeams },
    { data: teams },
  ] = await Promise.all([
    supabase
      .from("events")
      .select("*")
      .eq("id", eventId)
      .eq("club_id", clubId)
      .maybeSingle(),
    fetchClubMembersWithProfiles(supabase, clubId),
    supabase
      .from("tasks")
      .select("*")
      .eq("club_id", clubId)
      .eq("event_id", eventId)
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("blockers")
      .select("*")
      .eq("club_id", clubId)
      .eq("event_id", eventId)
      .order("created_at", { ascending: false }),
    supabase
      .from("event_teams")
      .select("team_id")
      .eq("club_id", clubId)
      .eq("event_id", eventId),
    supabase.from("teams").select("id, name").eq("club_id", clubId),
  ]);

  if (!event) notFound();

  const canManage = hasPermission(auth.activeMembership.role, "events:manage");
  const memberMap = new Map(members.map((m) => [m.id, m.fullName]));
  const teamMap = new Map((teams ?? []).map((t) => [t.id, t.name]));
  const assignedTeamNames = (eventTeams ?? [])
    .map((et) => teamMap.get(et.team_id))
    .filter((n): n is string => Boolean(n));

  const taskList = tasks ?? [];
  const blockerList = blockers ?? [];
  const health = computeEventHealth(taskList, blockerList);

  const checklistItems = Array.isArray(event.checklist)
    ? (event.checklist as { id: string; label: string; done: boolean }[])
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Events
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {event.title}
            </h1>
            <StatusBadge value={event.status} />
            <StatusBadge value={health.healthStatus} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {format(new Date(event.starts_at), "PPpp")}
            </span>
            {event.venue ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {event.venue}
              </span>
            ) : null}
            <span>
              Organizer:{" "}
              <strong className="text-foreground">
                {event.organizer_id
                  ? memberMap.get(event.organizer_id) ?? "Organizer"
                  : "Club Team"}
              </strong>
            </span>
          </div>
        </div>

        {canManage ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/events/${event.id}/edit`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Edit3 className="h-4 w-4" />
              Edit
            </Link>
            <DeleteEventButton eventId={event.id} eventTitle={event.title} />
          </div>
        ) : null}
      </div>

      {/* Event Health Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              Completion
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">
              {health.completionPercentage}%
            </p>
            <p className="text-xs text-muted-foreground">
              {health.completedTasks} of {health.totalTasks} tasks done
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              Pending Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">
              {health.pendingTasks}
            </p>
            <p className="text-xs text-muted-foreground">
              {health.overdueTasks} overdue
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              Open Blockers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">
              {health.unresolvedBlockers}
            </p>
            <p className="text-xs text-muted-foreground">
              {health.reasons[0]}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              Assigned Teams
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1.5">
              {assignedTeamNames.length > 0 ? (
                assignedTeamNames.map((name) => (
                  <Badge key={name} variant="secondary">
                    <Users className="h-3 w-3" />
                    {name}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">
                  No teams assigned
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {event.description ? (
        <Card>
          <CardHeader>
            <CardTitle>About Event</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {event.description}
            </p>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Preparation Checklist</CardTitle>
            <CardDescription>
              {checklistItems.filter((i) => i.done).length} of{" "}
              {checklistItems.length} items checked
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EventChecklist
              eventId={event.id}
              initialItems={checklistItems}
              canEdit={canManage}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Event Tasks</CardTitle>
              <CardDescription>
                Owners and deadlines for this event
              </CardDescription>
            </div>
            <Link
              href={`/tasks?eventId=${event.id}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Manage in Tasks
            </Link>
          </CardHeader>
          <CardContent>
            {taskList.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No tasks linked to this event yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {taskList.map((task) => (
                  <Link
                    key={task.id}
                    href={`/tasks/${task.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm transition-colors hover:bg-muted/40"
                  >
                    <div>
                      <p className="font-medium text-foreground">{task.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Owner:{" "}
                        {task.assignee_id
                          ? memberMap.get(task.assignee_id) ?? "Member"
                          : "Unassigned"}{" "}
                        · Due:{" "}
                        {task.due_date
                          ? format(new Date(task.due_date), "PP")
                          : "No due date"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge value={task.priority} />
                      <StatusBadge value={task.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {health.nextDeadlines.length > 0 ? (
              <div className="mt-4 rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-xs font-semibold text-foreground">
                  Next Important Deadlines
                </p>
                <ul className="mt-2 space-y-1 text-xs">
                  {health.nextDeadlines.map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <Link
                        href={`/tasks/${d.id}`}
                        className="truncate text-foreground hover:text-primary"
                      >
                        {d.title}
                      </Link>
                      <span
                        className={
                          d.overdue
                            ? "shrink-0 font-semibold text-destructive"
                            : "shrink-0 text-muted-foreground"
                        }
                      >
                        {format(new Date(d.dueDate), "PP")}
                        {d.overdue ? " (Overdue)" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {blockerList.some((b) => b.status !== "resolved") ? (
              <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Active Event Blockers
                </p>
                <ul className="mt-2 space-y-1 text-xs text-foreground">
                  {blockerList
                    .filter((b) => b.status !== "resolved")
                    .map((b) => (
                      <li key={b.id}>
                        • {b.title} ({b.urgency})
                      </li>
                    ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
