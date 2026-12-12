import { redirect } from "next/navigation";
import {
  CalendarWorkspace,
  type CalendarEventEntry,
  type CalendarTaskEntry,
} from "@/components/calendar/calendar-workspace";
import { getAuthContext } from "@/lib/auth/session";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const clubId = auth.activeClub.id;
  const [members, { data: events }, { data: tasks }, { data: teams }] =
    await Promise.all([
      fetchClubMembersWithProfiles(supabase, clubId),
      supabase
        .from("events")
        .select("id, title, starts_at, venue, status")
        .eq("club_id", clubId)
        .order("starts_at", { ascending: true }),
      supabase
        .from("tasks")
        .select("id, title, due_date, status, priority, event_id, team_id, assignee_id")
        .eq("club_id", clubId)
        .not("due_date", "is", null),
      supabase.from("teams").select("id, name").eq("club_id", clubId).order("name"),
    ]);

  const memberMap = new Map(members.map((m) => [m.id, m.fullName]));

  const eventEntries: CalendarEventEntry[] = (events ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    startsAt: e.starts_at,
    venue: e.venue,
    status: e.status,
  }));

  const taskEntries: CalendarTaskEntry[] = (tasks ?? [])
    .filter((t): t is typeof t & { due_date: string } => Boolean(t.due_date))
    .map((t) => ({
      id: t.id,
      title: t.title,
      dueDate: t.due_date,
      status: t.status,
      priority: t.priority,
      eventId: t.event_id,
      teamId: t.team_id,
      assigneeId: t.assignee_id,
      assigneeName: t.assignee_id
        ? memberMap.get(t.assignee_id) ?? "Member"
        : "Unassigned",
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Calendar &amp; Deadlines
        </h1>
        <p className="text-sm text-muted-foreground">
          Monthly and weekly view of club events and task deadlines for{" "}
          {auth.activeClub.name}.
        </p>
      </div>

      <CalendarWorkspace
        events={eventEntries}
        tasks={taskEntries}
        teams={teams ?? []}
        currentMemberId={auth.activeMembership.id}
        initialNowIso={new Date().toISOString()}
      />
    </div>
  );
}
