import { redirect } from "next/navigation";
import {
  BlockersWorkspace,
  type BlockerItemView,
} from "@/components/blockers/blockers-workspace";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/constants/roles";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function BlockersPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const clubId = auth.activeClub.id;
  const [members, { data: blockers }, { data: events }, { data: tasks }] =
    await Promise.all([
      fetchClubMembersWithProfiles(supabase, clubId),
      supabase
        .from("blockers")
        .select("*")
        .eq("club_id", clubId)
        .order("created_at", { ascending: false }),
      supabase.from("events").select("id, title").eq("club_id", clubId),
      supabase.from("tasks").select("id, title").eq("club_id", clubId),
    ]);

  const memberMap = new Map(members.map((m) => [m.id, m.fullName]));
  const eventMap = new Map((events ?? []).map((e) => [e.id, e.title]));
  const taskMap = new Map((tasks ?? []).map((t) => [t.id, t.title]));

  const items: BlockerItemView[] = (blockers ?? []).map((b) => ({
    id: b.id,
    title: b.title,
    description: b.description,
    urgency: b.urgency,
    status: b.status,
    eventTitle: b.event_id ? eventMap.get(b.event_id) ?? null : null,
    taskTitle: b.task_id ? taskMap.get(b.task_id) ?? null : null,
    reporterName: b.reported_by
      ? memberMap.get(b.reported_by) ?? "Member"
      : "Member",
    ownerId: b.owner_id,
    ownerName: b.owner_id ? memberMap.get(b.owner_id) ?? "Owner" : null,
    resolutionNotes: b.resolution_notes,
    createdAt: b.created_at,
    resolvedAt: b.resolved_at,
  }));

  const canReport = hasPermission(
    auth.activeMembership.role,
    "blockers:report"
  );
  const canResolve = hasPermission(
    auth.activeMembership.role,
    "blockers:resolve"
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Blocker Radar
        </h1>
        <p className="text-sm text-muted-foreground">
          Report obstacles early and track resolution ownership across{" "}
          {auth.activeClub.name}.
        </p>
      </div>

      <BlockersWorkspace
        blockers={items}
        events={events ?? []}
        tasks={tasks ?? []}
        members={members}
        canReport={canReport}
        canResolve={canResolve}
      />
    </div>
  );
}
