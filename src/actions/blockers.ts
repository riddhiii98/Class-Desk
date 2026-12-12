"use server";

import { revalidatePath } from "next/cache";
import { verifyClubRecord } from "@/lib/auth/club-scope";
import { requireClubPermission } from "@/lib/auth/guards";
import { dispatchNotification, logClubActivity } from "@/lib/services/activity";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  blockerCreateSchema,
  blockerUpdateSchema,
} from "@/lib/validation/workspace";
import type { ActionResult } from "@/actions/auth";
import type { z } from "zod";

export async function reportBlockerAction(
  input: z.input<typeof blockerCreateSchema>
): Promise<ActionResult & { blockerId?: string }> {
  const parsed = blockerCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid blocker report.",
    };
  }

  try {
    const ctx = await requireClubPermission("blockers:report");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const [validEvent, validTask] = await Promise.all([
      verifyClubRecord(supabase, "events", parsed.data.eventId, ctx.activeClub.id),
      verifyClubRecord(supabase, "tasks", parsed.data.taskId, ctx.activeClub.id),
    ]);
    if (!validEvent || !validTask) {
      return {
        ok: false,
        message: "Linked event or task does not belong to the active club.",
      };
    }

    const { data: created, error } = await supabase
      .from("blockers")
      .insert({
        club_id: ctx.activeClub.id,
        event_id: parsed.data.eventId || null,
        task_id: parsed.data.taskId || null,
        reported_by: ctx.activeMembership.id,
        title: parsed.data.title,
        description: parsed.data.description,
        urgency: parsed.data.urgency,
        status: "open",
      })
      .select("id")
      .single();

    if (error || !created) {
      return {
        ok: false,
        message: error?.message ?? "Failed to report blocker.",
      };
    }

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "blocker.reported",
      entityType: "blocker",
      entityId: created.id,
      summary: `Reported ${parsed.data.urgency} blocker "${parsed.data.title}"`,
    });

    // Notify secretaries & admins in this club
    const { data: leads } = await supabase
      .from("club_members")
      .select("user_id")
      .eq("club_id", ctx.activeClub.id)
      .in("role", ["admin", "secretary"])
      .eq("status", "active");

    for (const lead of leads ?? []) {
      if (lead.user_id !== ctx.user.id) {
        await dispatchNotification({
          supabase,
          clubId: ctx.activeClub.id,
          userId: lead.user_id,
          type: "blocker_reported",
          title: "New Blocker Escalated",
          message: `${parsed.data.urgency.toUpperCase()}: ${parsed.data.title}`,
          entityType: "blocker",
          entityId: created.id,
          dedupeKey: `blocker-reported:${created.id}:${lead.user_id}`,
        });
      }
    }

    revalidatePath("/blockers");
    revalidatePath("/dashboard");
    if (parsed.data.eventId) revalidatePath(`/events/${parsed.data.eventId}`);
    if (parsed.data.taskId) revalidatePath(`/tasks/${parsed.data.taskId}`);
    return { ok: true, blockerId: created.id, message: "Blocker reported." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function updateBlockerResolutionAction(
  input: z.input<typeof blockerUpdateSchema>
): Promise<ActionResult> {
  const parsed = blockerUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid blocker update.",
    };
  }

  try {
    const ctx = await requireClubPermission("blockers:resolve");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { data: existing } = await supabase
      .from("blockers")
      .select("title, reported_by, event_id, task_id")
      .eq("id", parsed.data.blockerId)
      .eq("club_id", ctx.activeClub.id)
      .maybeSingle();

    if (!existing) return { ok: false, message: "Blocker not found." };

    const validOwner = await verifyClubRecord(
      supabase,
      "club_members",
      parsed.data.ownerId,
      ctx.activeClub.id
    );
    if (!validOwner) {
      return { ok: false, message: "Assigned owner does not belong to this club." };
    }

    const isResolved = parsed.data.status === "resolved";
    const { error } = await supabase
      .from("blockers")
      .update({
        status: parsed.data.status,
        owner_id: parsed.data.ownerId || null,
        resolution_notes: parsed.data.resolutionNotes || null,
        resolved_at: isResolved ? new Date().toISOString() : null,
      })
      .eq("id", parsed.data.blockerId)
      .eq("club_id", ctx.activeClub.id);

    if (error) return { ok: false, message: error.message };

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: isResolved ? "blocker.resolved" : "blocker.updated",
      entityType: "blocker",
      entityId: parsed.data.blockerId,
      summary: isResolved
        ? `Resolved blocker "${existing.title}"`
        : `Updated blocker "${existing.title}" (${parsed.data.status.replace("_", " ")})`,
    });

    if (existing.reported_by) {
      const { data: reporter } = await supabase
        .from("club_members")
        .select("user_id")
        .eq("id", existing.reported_by)
        .maybeSingle();

      if (reporter && reporter.user_id !== ctx.user.id) {
        await dispatchNotification({
          supabase,
          clubId: ctx.activeClub.id,
          userId: reporter.user_id,
          type: "blocker_updated",
          title: isResolved ? "Blocker Resolved" : "Blocker Status Updated",
          message: `"${existing.title}" is now ${parsed.data.status.replace("_", " ")}`,
          entityType: "blocker",
          entityId: parsed.data.blockerId,
          dedupeKey: `blocker-status:${parsed.data.blockerId}:${parsed.data.status}:${reporter.user_id}`,
        });
      }
    }

    revalidatePath("/blockers");
    revalidatePath("/dashboard");
    if (existing.event_id) revalidatePath(`/events/${existing.event_id}`);
    if (existing.task_id) revalidatePath(`/tasks/${existing.task_id}`);
    return { ok: true, message: "Blocker updated." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
