import { redirect } from "next/navigation";
import {
  TasksWorkspace,
  type TaskItemView,
} from "@/components/tasks/tasks-workspace";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/constants/roles";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string }>;
}) {
  const params = await searchParams;
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const clubId = auth.activeClub.id;
  const [members, { data: tasks }, { data: events }, { data: teams }] =
    await Promise.all([
      fetchClubMembersWithProfiles(supabase, clubId),
      supabase
        .from("tasks")
        .select("*")
        .eq("club_id", clubId)
        .order("due_date", { ascending: true, nullsFirst: false }),
      supabase
        .from("events")
        .select("id, title")
        .eq("club_id", clubId)
        .order("starts_at", { ascending: true }),
      supabase
        .from("teams")
        .select("id, name")
        .eq("club_id", clubId)
        .order("name"),
    ]);

  const memberMap = new Map(members.map((m) => [m.id, m.fullName]));
  const eventMap = new Map((events ?? []).map((e) => [e.id, e.title]));
  const teamMap = new Map((teams ?? []).map((t) => [t.id, t.name]));

  const taskViews: TaskItemView[] = (tasks ?? []).map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    eventId: t.event_id,
    eventTitle: t.event_id ? eventMap.get(t.event_id) ?? null : null,
    teamId: t.team_id,
    teamName: t.team_id ? teamMap.get(t.team_id) ?? null : null,
    assigneeId: t.assignee_id,
    assigneeName: t.assignee_id
      ? memberMap.get(t.assignee_id) ?? "Member"
      : "Unassigned",
    priority: t.priority,
    status: t.status,
    startDate: t.start_date,
    dueDate: t.due_date,
    updatedAt: t.updated_at,
  }));

  const canAssign = hasPermission(auth.activeMembership.role, "tasks:assign");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Tasks &amp; Ownership Board
        </h1>
        <p className="text-sm text-muted-foreground">
          Every responsibility in {auth.activeClub.name} with clear owners,
          priorities, and deadlines.
        </p>
      </div>

      <TasksWorkspace
        tasks={taskViews}
        events={events ?? []}
        teams={teams ?? []}
        members={members}
        canAssign={canAssign}
        currentMemberId={auth.activeMembership.id}
        initialEventId={params.eventId ?? ""}
        nowIso={new Date().toISOString()}
      />
    </div>
  );
}
