import { redirect } from "next/navigation";
import {
  AnnouncementsWorkspace,
  type ActivityFeedItem,
  type AnnouncementItemView,
} from "@/components/announcements/announcements-workspace";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/constants/roles";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const clubId = auth.activeClub.id;
  const [members, { data: announcements }, { data: activities }, { data: events }] =
    await Promise.all([
      fetchClubMembersWithProfiles(supabase, clubId),
      supabase
        .from("announcements")
        .select("*")
        .eq("club_id", clubId)
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("activity_logs")
        .select("*")
        .eq("club_id", clubId)
        .order("created_at", { ascending: false })
        .limit(40),
      supabase.from("events").select("id, title").eq("club_id", clubId),
    ]);

  const memberMap = new Map(members.map((m) => [m.id, m.fullName]));
  const eventMap = new Map((events ?? []).map((e) => [e.id, e.title]));

  const announcementViews: AnnouncementItemView[] = (announcements ?? []).map(
    (a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      priority: a.priority,
      pinned: a.pinned,
      authorName: a.author_id
        ? memberMap.get(a.author_id) ?? "Secretary"
        : "Club Desk",
      eventTitle: a.event_id ? eventMap.get(a.event_id) ?? null : null,
      createdAt: a.created_at,
    })
  );

  const feedItems: ActivityFeedItem[] = (activities ?? []).map((act) => ({
    id: act.id,
    actorName: act.actor_id ? memberMap.get(act.actor_id) ?? "Member" : "System",
    action: act.action,
    entityType: act.entity_type,
    summary: act.summary,
    createdAt: act.created_at,
  }));

  const canPublish = hasPermission(
    auth.activeMembership.role,
    "announcements:publish"
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Announcements &amp; Activity Feed
        </h1>
        <p className="text-sm text-muted-foreground">
          Official club updates and chronological audit history for{" "}
          {auth.activeClub.name}.
        </p>
      </div>

      <AnnouncementsWorkspace
        announcements={announcementViews}
        activities={feedItems}
        events={events ?? []}
        canPublish={canPublish}
      />
    </div>
  );
}
