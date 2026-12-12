"use server";

import { revalidatePath } from "next/cache";
import { filterClubTeamIds, verifyClubRecord } from "@/lib/auth/club-scope";
import { requireClubPermission } from "@/lib/auth/guards";
import { dispatchNotification, logClubActivity } from "@/lib/services/activity";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { eventSchema, type checklistItemSchema } from "@/lib/validation/workspace";
import type { ActionResult } from "@/actions/auth";
import type { z } from "zod";

type ChecklistItem = z.infer<typeof checklistItemSchema>;

export async function createEventAction(
  input: z.input<typeof eventSchema>
): Promise<ActionResult & { eventId?: string }> {
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid event data.",
    };
  }

  try {
    const ctx = await requireClubPermission("events:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const validOrganizer = await verifyClubRecord(
      supabase,
      "club_members",
      parsed.data.organizerId,
      ctx.activeClub.id
    );
    if (!validOrganizer) {
      return { ok: false, message: "Organizer does not belong to this club." };
    }

    const { data: created, error } = await supabase
      .from("events")
      .insert({
        club_id: ctx.activeClub.id,
        title: parsed.data.title,
        description: parsed.data.description || null,
        category: parsed.data.category,
        starts_at: new Date(parsed.data.startsAt).toISOString(),
        ends_at: parsed.data.endsAt
          ? new Date(parsed.data.endsAt).toISOString()
          : null,
        venue: parsed.data.venue || null,
        organizer_id: parsed.data.organizerId || ctx.activeMembership.id,
        status: parsed.data.status,
        checklist: parsed.data.checklist,
        created_by: ctx.activeMembership.id,
      })
      .select("id")
      .single();

    if (error || !created) {
      return { ok: false, message: error?.message ?? "Failed to create event." };
    }

    const scopedTeamIds = await filterClubTeamIds(
      supabase,
      parsed.data.teamIds,
      ctx.activeClub.id
    );
    if (scopedTeamIds.length > 0) {
      await supabase.from("event_teams").insert(
        scopedTeamIds.map((teamId) => ({
          club_id: ctx.activeClub.id,
          event_id: created.id,
          team_id: teamId,
        }))
      );
    }

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "event.created",
      entityType: "event",
      entityId: created.id,
      summary: `Scheduled event "${parsed.data.title}"`,
    });

    revalidatePath("/events");
    revalidatePath("/dashboard");
    revalidatePath("/calendar");
    return { ok: true, eventId: created.id, message: "Event created." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function updateEventAction(
  eventId: string,
  input: z.input<typeof eventSchema>
): Promise<ActionResult> {
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid event details.",
    };
  }

  try {
    const ctx = await requireClubPermission("events:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { error } = await supabase
      .from("events")
      .update({
        title: parsed.data.title,
        description: parsed.data.description || null,
        category: parsed.data.category,
        starts_at: new Date(parsed.data.startsAt).toISOString(),
        ends_at: parsed.data.endsAt
          ? new Date(parsed.data.endsAt).toISOString()
          : null,
        venue: parsed.data.venue || null,
        organizer_id: parsed.data.organizerId || null,
        status: parsed.data.status,
        checklist: parsed.data.checklist,
      })
      .eq("id", eventId)
      .eq("club_id", ctx.activeClub.id);

    if (error) return { ok: false, message: error.message };

    await supabase
      .from("event_teams")
      .delete()
      .eq("event_id", eventId)
      .eq("club_id", ctx.activeClub.id);

    const scopedTeamIds = await filterClubTeamIds(
      supabase,
      parsed.data.teamIds,
      ctx.activeClub.id
    );
    if (scopedTeamIds.length > 0) {
      await supabase.from("event_teams").insert(
        scopedTeamIds.map((teamId) => ({
          club_id: ctx.activeClub.id,
          event_id: eventId,
          team_id: teamId,
        }))
      );
    }

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "event.updated",
      entityType: "event",
      entityId: eventId,
      summary: `Updated event "${parsed.data.title}"`,
    });

    const { data: members } = await supabase
      .from("club_members")
      .select("user_id")
      .eq("club_id", ctx.activeClub.id)
      .eq("status", "active");

    const updateKey = new Date().toISOString().slice(0, 16);
    for (const member of members ?? []) {
      if (member.user_id !== ctx.user.id) {
        await dispatchNotification({
          supabase,
          clubId: ctx.activeClub.id,
          userId: member.user_id,
          type: "event_updated",
          title: "Event Details Updated",
          message: `"${parsed.data.title}" schedule or status was updated.`,
          entityType: "event",
          entityId: eventId,
          dedupeKey: `event-updated:${eventId}:${updateKey}:${member.user_id}`,
        });
      }
    }

    revalidatePath("/events");
    revalidatePath(`/events/${eventId}`);
    revalidatePath("/dashboard");
    revalidatePath("/calendar");
    return { ok: true, message: "Event updated." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function toggleEventChecklistItemAction(
  eventId: string,
  checklist: ChecklistItem[]
): Promise<ActionResult> {
  try {
    const ctx = await requireClubPermission("events:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { error } = await supabase
      .from("events")
      .update({ checklist })
      .eq("id", eventId)
      .eq("club_id", ctx.activeClub.id);

    if (error) return { ok: false, message: error.message };

    revalidatePath(`/events/${eventId}`);
    revalidatePath("/events");
    return { ok: true, message: "Checklist updated." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to update checklist.",
    };
  }
}

export async function deleteEventAction(eventId: string): Promise<ActionResult> {
  try {
    const ctx = await requireClubPermission("events:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { data: existing } = await supabase
      .from("events")
      .select("title")
      .eq("id", eventId)
      .eq("club_id", ctx.activeClub.id)
      .maybeSingle();

    const { error } = await supabase
      .from("events")
      .delete()
      .eq("id", eventId)
      .eq("club_id", ctx.activeClub.id);

    if (error) return { ok: false, message: error.message };

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "event.deleted",
      entityType: "event",
      entityId: eventId,
      summary: `Deleted event "${existing?.title ?? "Untitled"}"`,
    });

    revalidatePath("/events");
    revalidatePath("/dashboard");
    revalidatePath("/calendar");
    return { ok: true, message: "Event deleted." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
