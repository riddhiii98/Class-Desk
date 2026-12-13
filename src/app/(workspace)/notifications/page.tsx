import { redirect } from "next/navigation";
import {
  NotificationsWorkspace,
  type NotificationItemView,
} from "@/components/notifications/notifications-workspace";
import { getAuthContext } from "@/lib/auth/session";
import { canModifyFeatures } from "@/lib/constants/roles";
import {
  parseNotificationPreferences,
  syncDeadlineNotificationsForMember,
} from "@/lib/services/reminders";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const prefs = parseNotificationPreferences(
    auth.profile?.notification_preferences
  );

  // Sync deduplicated approaching/overdue task reminders safely
  await syncDeadlineNotificationsForMember({
    supabase,
    clubId: auth.activeClub.id,
    userId: auth.user.id,
    memberId: auth.activeMembership.id,
    preferences: prefs,
  });

  const { data: rows } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(60);

  const items: NotificationItemView[] = (rows ?? []).map((n) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    message: n.message,
    entityType: n.entity_type,
    entityId: n.entity_id,
    isRead: n.is_read,
    createdAt: n.created_at,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Notifications &amp; Reminders
        </h1>
        <p className="text-sm text-muted-foreground">
          Stay on top of task deadlines, event updates, blockers, and club
          announcements.
        </p>
      </div>

      <NotificationsWorkspace
        notifications={items}
        initialPreferences={prefs}
        canEdit={canModifyFeatures(auth.activeMembership.role)}
      />
    </div>
  );
}
