import { redirect } from "next/navigation";
import {
  TeamsWorkspace,
  type MemberWorkloadView,
  type TeamCardView,
} from "@/components/teams/teams-workspace";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/constants/roles";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TeamsPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const clubId = auth.activeClub.id;
  const nowIso = new Date().toISOString();

  const [members, { data: teams }, { data: teamMembers }, { data: tasks }, { data: blockers }] =
    await Promise.all([
      fetchClubMembersWithProfiles(supabase, clubId),
      supabase.from("teams").select("*").eq("club_id", clubId).order("name"),
      supabase.from("team_members").select("team_id, member_id").eq("club_id", clubId),
      supabase
        .from("tasks")
        .select("id, team_id, assignee_id, status, due_date")
        .eq("club_id", clubId),
      supabase
        .from("blockers")
        .select("id, owner_id, reported_by, status")
        .eq("club_id", clubId)
        .neq("status", "resolved"),
    ]);

  const memberMap = new Map(members.map((m) => [m.id, m.fullName]));
  const taskList = tasks ?? [];
  const blockerList = blockers ?? [];

  const teamViews: TeamCardView[] = (teams ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    color: t.color,
    leadName: t.lead_member_id
      ? memberMap.get(t.lead_member_id) ?? "Assigned Lead"
      : "Unassigned",
    memberCount: (teamMembers ?? []).filter((tm) => tm.team_id === t.id).length,
    openTasksCount: taskList.filter(
      (tk) => tk.team_id === t.id && tk.status !== "completed"
    ).length,
  }));

  const workloads: MemberWorkloadView[] = members.map((m) => {
    const ownedTasks = taskList.filter((tk) => tk.assignee_id === m.id);
    const openTasks = ownedTasks.filter((tk) => tk.status !== "completed").length;
    const overdueTasks = ownedTasks.filter(
      (tk) =>
        tk.status !== "completed" &&
        Boolean(tk.due_date) &&
        (tk.due_date ?? "") < nowIso
    ).length;
    const completedTasks = ownedTasks.filter(
      (tk) => tk.status === "completed"
    ).length;
    const openBlockers = blockerList.filter(
      (b) => b.owner_id === m.id || b.reported_by === m.id
    ).length;

    return {
      memberId: m.id,
      fullName: m.fullName,
      role: m.role,
      title: m.title,
      openTasks,
      overdueTasks,
      completedTasks,
      openBlockers,
    };
  });

  const canManageTeams = hasPermission(
    auth.activeMembership.role,
    "teams:manage"
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Teams &amp; Workload
        </h1>
        <p className="text-sm text-muted-foreground">
          Organize functional teams and monitor task load across{" "}
          {auth.activeClub.name}.
        </p>
      </div>

      <TeamsWorkspace
        teams={teamViews}
        members={members}
        workloads={workloads}
        canManageTeams={canManageTeams}
      />
    </div>
  );
}
