import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckSquare } from "lucide-react";
import { TeamRosterPanel } from "@/components/teams/team-member-controls";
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
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TeamDetailPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const clubId = auth.activeClub.id;
  const [
    { data: team },
    allMembers,
    { data: teamMembers },
    { data: tasks },
    { data: eventTeams },
  ] = await Promise.all([
    supabase
      .from("teams")
      .select("*")
      .eq("id", teamId)
      .eq("club_id", clubId)
      .maybeSingle(),
    fetchClubMembersWithProfiles(supabase, clubId),
    supabase
      .from("team_members")
      .select("member_id")
      .eq("club_id", clubId)
      .eq("team_id", teamId),
    supabase
      .from("tasks")
      .select("id, title, status, priority, due_date")
      .eq("club_id", clubId)
      .eq("team_id", teamId)
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("event_teams")
      .select("event_id")
      .eq("club_id", clubId)
      .eq("team_id", teamId),
  ]);

  if (!team) notFound();

  const eventIds = (eventTeams ?? []).map((et) => et.event_id);
  const { data: events } =
    eventIds.length > 0
      ? await supabase
          .from("events")
          .select("id, title, status")
          .in("id", eventIds)
      : { data: [] };

  const assignedIds = new Set((teamMembers ?? []).map((tm) => tm.member_id));
  const assignedMembers = allMembers.filter((m) => assignedIds.has(m.id));
  const availableMembers = allMembers.filter((m) => !assignedIds.has(m.id));
  const canManage = hasPermission(auth.activeMembership.role, "teams:manage");

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/teams"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Teams
        </Link>
        <div className="mt-2 flex items-center gap-3">
          <span
            className="h-4 w-4 rounded-full"
            style={{ backgroundColor: team.color }}
          />
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {team.name}
          </h1>
        </div>
        {team.description ? (
          <p className="mt-1 text-sm text-muted-foreground">{team.description}</p>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Team Roster</CardTitle>
            <CardDescription>
              {assignedMembers.length} member
              {assignedMembers.length === 1 ? "" : "s"} assigned
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TeamRosterPanel
              teamId={team.id}
              assignedMembers={assignedMembers}
              availableMembers={availableMembers}
              canManage={canManage}
            />
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-primary" />
                Assigned Events
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(events ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Not assigned to any events yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {(events ?? []).map((ev) => (
                    <Link
                      key={ev.id}
                      href={`/events/${ev.id}`}
                      className="flex items-center justify-between rounded-lg border border-border p-3 text-sm hover:bg-muted/40"
                    >
                      <span className="font-medium text-foreground">{ev.title}</span>
                      <StatusBadge value={ev.status} />
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-secondary" />
                Team Tasks
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(tasks ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No tasks assigned to this team yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {(tasks ?? []).map((t) => (
                    <Link
                      key={t.id}
                      href={`/tasks/${t.id}`}
                      className="flex items-center justify-between rounded-lg border border-border p-3 text-sm hover:bg-muted/40"
                    >
                      <span className="font-medium text-foreground">{t.title}</span>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge value={t.priority} />
                        <StatusBadge value={t.status} />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
