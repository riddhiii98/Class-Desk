import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/types";

interface ActivityLogParams {
  supabase: SupabaseClient<Database>;
  clubId: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, Json>;
}

/** Append an audit record to activity_logs without failing the caller if logging lags. */
export async function logClubActivity({
  supabase,
  clubId,
  actorId,
  action,
  entityType,
  entityId = null,
  summary,
  metadata = {},
}: ActivityLogParams) {
  await supabase.from("activity_logs").insert({
    club_id: clubId,
    actor_id: actorId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    summary,
    metadata,
  });
}

interface NotificationParams {
  supabase: SupabaseClient<Database>;
  clubId: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  dedupeKey?: string | null;
}

/** Create an in-app notification safely, ignoring duplicate dedupe keys. */
export async function dispatchNotification({
  supabase,
  clubId,
  userId,
  type,
  title,
  message,
  entityType = null,
  entityId = null,
  dedupeKey = null,
}: NotificationParams) {
  const { error } = await supabase.from("notifications").insert({
    club_id: clubId,
    user_id: userId,
    type,
    title,
    message,
    entity_type: entityType,
    entity_id: entityId,
    dedupe_key: dedupeKey,
  });

  // Ignore unique violation on (user_id, dedupe_key) to prevent duplicate alerts
  if (error && error.code !== "23505") {
    console.error("Failed to dispatch notification:", error.message);
  }
}
