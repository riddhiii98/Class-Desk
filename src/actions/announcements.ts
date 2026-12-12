"use server";

import { revalidatePath } from "next/cache";
import { requireClubPermission } from "@/lib/auth/guards";
import { dispatchNotification, logClubActivity } from "@/lib/services/activity";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { announcementSchema } from "@/lib/validation/productivity";
import type { ActionResult } from "@/actions/auth";
import type { z } from "zod";

export async function createAnnouncementAction(
  input: z.input<typeof announcementSchema>
): Promise<ActionResult> {
  const parsed = announcementSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid announcement data.",
    };
  }

  try {
    const ctx = await requireClubPermission("announcements:publish");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { data: created, error } = await supabase
      .from("announcements")
      .insert({
        club_id: ctx.activeClub.id,
        event_id: parsed.data.eventId || null,
        author_id: ctx.activeMembership.id,
        title: parsed.data.title,
        body: parsed.data.body,
        priority: parsed.data.priority,
        pinned: parsed.data.pinned,
      })
      .select("id")
      .single();

    if (error || !created) {
      return {
        ok: false,
        message: error?.message ?? "Failed to publish announcement.",
      };
    }

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "announcement.published",
      entityType: "announcement",
      entityId: created.id,
      summary: `Published announcement "${parsed.data.title}"`,
    });

    // Notify active club members
    const { data: members } = await supabase
      .from("club_members")
      .select("user_id")
      .eq("club_id", ctx.activeClub.id)
      .eq("status", "active");

    for (const member of members ?? []) {
      if (member.user_id !== ctx.user.id) {
        await dispatchNotification({
          supabase,
          clubId: ctx.activeClub.id,
          userId: member.user_id,
          type: "announcement",
          title:
            parsed.data.priority === "urgent"
              ? `Urgent Announcement: ${parsed.data.title}`
              : `New Announcement: ${parsed.data.title}`,
          message: parsed.data.body.slice(0, 140),
          entityType: "announcement",
          entityId: created.id,
          dedupeKey: `announcement:${created.id}:${member.user_id}`,
        });
      }
    }

    revalidatePath("/announcements");
    revalidatePath("/dashboard");
    return { ok: true, message: "Announcement published." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function togglePinAnnouncementAction(
  announcementId: string,
  pinned: boolean
): Promise<ActionResult> {
  try {
    const ctx = await requireClubPermission("announcements:publish");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { error } = await supabase
      .from("announcements")
      .update({ pinned })
      .eq("id", announcementId)
      .eq("club_id", ctx.activeClub.id);

    if (error) return { ok: false, message: error.message };

    revalidatePath("/announcements");
    return {
      ok: true,
      message: pinned ? "Announcement pinned." : "Announcement unpinned.",
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function deleteAnnouncementAction(
  announcementId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireClubPermission("announcements:publish");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { error } = await supabase
      .from("announcements")
      .delete()
      .eq("id", announcementId)
      .eq("club_id", ctx.activeClub.id);

    if (error) return { ok: false, message: error.message };

    revalidatePath("/announcements");
    return { ok: true, message: "Announcement deleted." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
