"use server";

import { revalidatePath } from "next/cache";
import { requireAuthContext } from "@/lib/auth/guards";
import { canModifyFeatures } from "@/lib/constants/roles";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  notificationPreferencesSchema,
  type NotificationPreferences,
} from "@/lib/validation/productivity";
import type { ActionResult } from "@/actions/auth";

export async function markNotificationReadAction(
  notificationId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    if (!ctx.memberships.some((m) => canModifyFeatures(m.role))) {
      return {
        ok: false,
        message: "Only Club Admins or Team Leaders can modify notification status.",
      };
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("user_id", ctx.user.id);

    if (error) return { ok: false, message: error.message };

    revalidatePath("/notifications");
    revalidatePath("/", "layout");
    return { ok: true, message: "Marked as read." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to update notification.",
    };
  }
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    if (!ctx.memberships.some((m) => canModifyFeatures(m.role))) {
      return {
        ok: false,
        message: "Only Club Admins or Team Leaders can modify notification status.",
      };
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("user_id", ctx.user.id)
      .eq("is_read", false);

    if (error) return { ok: false, message: error.message };

    revalidatePath("/notifications");
    revalidatePath("/", "layout");
    return { ok: true, message: "All notifications marked as read." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to mark all read.",
    };
  }
}

export async function updateNotificationPreferencesAction(
  prefs: NotificationPreferences
): Promise<ActionResult> {
  const parsed = notificationPreferencesSchema.safeParse(prefs);
  if (!parsed.success) {
    return { ok: false, message: "Invalid notification preference settings." };
  }

  try {
    const ctx = await requireAuthContext();
    if (!ctx.memberships.some((m) => canModifyFeatures(m.role))) {
      return {
        ok: false,
        message: "Only Club Admins or Team Leaders can modify reminder preferences.",
      };
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { error } = await supabase
      .from("profiles")
      .update({ notification_preferences: parsed.data })
      .eq("id", ctx.user.id);

    if (error) return { ok: false, message: error.message };

    revalidatePath("/notifications");
    return { ok: true, message: "Reminder preferences saved." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to save preferences.",
    };
  }
}
