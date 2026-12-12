import { redirect } from "next/navigation";
import {
  EventsDirectory,
  type EventListItem,
} from "@/components/events/events-directory";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/constants/roles";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { computeEventHealth } from "@/lib/services/event-health";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const clubId = auth.activeClub.id;
  const [members, { data: events }, { data: tasks }, { data: blockers }, { data: teams }, { data: eventTeams }] =
    await Promise.all([
      fetchClubMembersWithProfiles(supabase, clubId),
      supabase
        .from("events")
        .select("*")
        .eq("club_id", clubId)
        .order("starts_at", { ascending: true }),
      supabase
        .from("tasks")
        .select("id, event_id, status, due_date")
        .eq("club_id", clubId),
      supabase
        .from("blockers")
        .select("id, event_id, status, urgency")
        .eq("club_id", clubId),
      supabase.from("teams").select("id, name").eq("club_id", clubId),
      supabase.from("event_teams").select("event_id, team_id").eq("club_id", clubId),
    ]);

  const memberMap = new Map(members.map((m) => [m.id, m.fullName]));
  const teamMap = new Map((teams ?? []).map((t) => [t.id, t.name]));

  const items: EventListItem[] = (events ?? []).map((ev) => {
    const evTasks = (tasks ?? []).filter((t) => t.event_id === ev.id);
    const evBlockers = (blockers ?? []).filter((b) => b.event_id === ev.id);
    const health = computeEventHealth(evTasks, evBlockers);
    const teamNames = (eventTeams ?? [])
      .filter((et) => et.event_id === ev.id)
      .map((et) => teamMap.get(et.team_id))
      .filter((n): n is string => Boolean(n));

    return {
      id: ev.id,
      title: ev.title,
      category: ev.category,
      startsAt: ev.starts_at,
      venue: ev.venue,
      status: ev.status,
      organizerName: ev.organizer_id
        ? memberMap.get(ev.organizer_id) ?? "Organizer"
        : "Club Team",
      teamNames,
      totalTasks: health.totalTasks,
      completedTasks: health.completedTasks,
      completionPercentage: health.completionPercentage,
      healthStatus: health.healthStatus,
    };
  });

  const canCreate = hasPermission(auth.activeMembership.role, "events:manage");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Events &amp; Coordination
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage event dates, venues, checklists, assigned teams, and live prep
          health for {auth.activeClub.name}.
        </p>
      </div>

      <EventsDirectory events={items} canCreate={canCreate} />
    </div>
  );
}
