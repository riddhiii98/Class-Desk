import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EventForm } from "@/components/events/event-form";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/constants/roles";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function EditEventPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  if (!hasPermission(auth.activeMembership.role, "events:manage")) {
    redirect(`/events/${eventId}`);
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const [{ data: event }, members, { data: teams }, { data: eventTeams }] =
    await Promise.all([
      supabase
        .from("events")
        .select("*")
        .eq("id", eventId)
        .eq("club_id", auth.activeClub.id)
        .maybeSingle(),
      fetchClubMembersWithProfiles(supabase, auth.activeClub.id),
      supabase
        .from("teams")
        .select("id, name")
        .eq("club_id", auth.activeClub.id)
        .order("name"),
      supabase
        .from("event_teams")
        .select("team_id")
        .eq("club_id", auth.activeClub.id)
        .eq("event_id", eventId),
    ]);

  if (!event) notFound();

  const checklist = Array.isArray(event.checklist)
    ? (event.checklist as { id: string; label: string; done: boolean }[])
    : [];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Edit Event
          </h1>
          <p className="text-sm text-muted-foreground">{event.title}</p>
        </div>
        <Link
          href={`/events/${event.id}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Update Event Details</CardTitle>
          <CardDescription>
            Changes are logged to the club activity feed automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <EventForm
            mode="edit"
            eventId={event.id}
            members={members}
            teams={teams ?? []}
            initial={{
              title: event.title,
              description: event.description ?? "",
              category: event.category,
              startsAt: event.starts_at,
              endsAt: event.ends_at ?? "",
              venue: event.venue ?? "",
              organizerId: event.organizer_id ?? "",
              status: event.status,
              teamIds: (eventTeams ?? []).map((et) => et.team_id),
              checklist,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
