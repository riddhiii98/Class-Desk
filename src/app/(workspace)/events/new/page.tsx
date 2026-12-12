import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EventForm } from "@/components/events/event-form";
import { TemplateQuickStart } from "@/components/events/template-quick-start";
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

export default async function NewEventPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  if (!hasPermission(auth.activeMembership.role, "events:manage")) {
    redirect("/events");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const [members, { data: teams }, { data: templates }] = await Promise.all([
    fetchClubMembersWithProfiles(supabase, auth.activeClub.id),
    supabase
      .from("teams")
      .select("id, name")
      .eq("club_id", auth.activeClub.id)
      .order("name"),
    supabase
      .from("event_templates")
      .select("id, name, category")
      .or(`club_id.is.null,club_id.eq.${auth.activeClub.id}`)
      .order("name"),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Create Club Event
          </h1>
          <p className="text-sm text-muted-foreground">
            Set schedule, organizer, participating teams, and prep checklist.
          </p>
        </div>
        <Link
          href="/events"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
      </div>

      {(templates ?? []).length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick-Start from Template</CardTitle>
            <CardDescription>
              Pre-populate checklist items and starter tasks automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TemplateQuickStart templates={templates ?? []} />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Event Details</CardTitle>
          <CardDescription>
            Once created, tasks and blockers can be linked directly to this event.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <EventForm mode="create" members={members} teams={teams ?? []} />
        </CardContent>
      </Card>
    </div>
  );
}
