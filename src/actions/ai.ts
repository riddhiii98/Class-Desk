"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verifyClubRecord } from "@/lib/auth/club-scope";
import { requireClubPermission } from "@/lib/auth/guards";
import { logClubActivity } from "@/lib/services/activity";
import { computeEventHealth } from "@/lib/services/event-health";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { TASK_PRIORITIES } from "@/lib/validation/workspace";
import type { ActionResult } from "@/actions/auth";

const approveEventPlanSchema = z.object({
  eventName: z.string().trim().min(2).max(120),
  eventDescription: z.string().trim().max(2000).default(""),
  eventDate: z.string().min(1),
  category: z.string().trim().min(2).max(50).default("General"),
  checklist: z.array(z.string().trim().min(1).max(160)).max(20),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(140),
        description: z.string().trim().max(500).default(""),
        priority: z.enum(TASK_PRIORITIES).default("medium"),
        daysBeforeEvent: z.number().int().min(0).max(90).default(3),
      })
    )
    .max(20),
});

const approveTaskBreakdownSchema = z.object({
  eventId: z.string().uuid().or(z.literal("")).optional().default(""),
  subtasks: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(140),
        description: z.string().trim().max(500).default(""),
        priority: z.enum(TASK_PRIORITIES).default("medium"),
      })
    )
    .min(1)
    .max(15),
});

export async function approveAiEventPlanAction(
  input: z.input<typeof approveEventPlanSchema>
): Promise<ActionResult & { eventId?: string }> {
  const parsed = approveEventPlanSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid approved plan.",
    };
  }

  try {
    const ctx = await requireClubPermission("events:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const eventStart = new Date(parsed.data.eventDate);
    if (Number.isNaN(eventStart.getTime())) {
      return { ok: false, message: "Invalid event date." };
    }

    const checklistJson = parsed.data.checklist.map((label) => ({
      id: crypto.randomUUID(),
      label,
      done: false,
    }));

    const { data: createdEvent, error: evError } = await supabase
      .from("events")
      .insert({
        club_id: ctx.activeClub.id,
        title: parsed.data.eventName,
        description: parsed.data.eventDescription || null,
        category: parsed.data.category,
        starts_at: eventStart.toISOString(),
        organizer_id: ctx.activeMembership.id,
        status: "planning",
        checklist: checklistJson,
        created_by: ctx.activeMembership.id,
      })
      .select("id")
      .single();

    if (evError || !createdEvent) {
      return {
        ok: false,
        message: evError?.message ?? "Failed to save approved event.",
      };
    }

    if (parsed.data.tasks.length > 0) {
      await supabase.from("tasks").insert(
        parsed.data.tasks.map((t) => {
          const due = new Date(
            eventStart.getTime() - t.daysBeforeEvent * 24 * 60 * 60 * 1000
          );
          return {
            club_id: ctx.activeClub.id,
            event_id: createdEvent.id,
            created_by: ctx.activeMembership.id,
            title: t.title,
            description: t.description || null,
            priority: t.priority,
            status: "pending" as const,
            due_date: due.toISOString(),
          };
        })
      );
    }

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "ai.event_plan_approved",
      entityType: "event",
      entityId: createdEvent.id,
      summary: `Approved AI plan for "${parsed.data.eventName}" (${parsed.data.tasks.length} tasks)`,
    });

    revalidatePath("/events");
    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    return {
      ok: true,
      eventId: createdEvent.id,
      message: "Approved AI event plan saved to workspace.",
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function approveAiTaskBreakdownAction(
  input: z.input<typeof approveTaskBreakdownSchema>
): Promise<ActionResult> {
  const parsed = approveTaskBreakdownSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Select at least one subtask.",
    };
  }

  try {
    const ctx = await requireClubPermission("tasks:assign");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { error } = await supabase.from("tasks").insert(
      parsed.data.subtasks.map((t) => ({
        club_id: ctx.activeClub.id,
        event_id: parsed.data.eventId || null,
        created_by: ctx.activeMembership.id,
        title: t.title,
        description: t.description || null,
        priority: t.priority,
        status: "pending" as const,
      }))
    );

    if (error) return { ok: false, message: error.message };

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "ai.task_breakdown_approved",
      entityType: "task",
      summary: `Approved ${parsed.data.subtasks.length} AI-suggested subtasks`,
    });

    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    return {
      ok: true,
      message: `Saved ${parsed.data.subtasks.length} approved subtasks.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function saveAiEventSummaryReportAction(input: {
  eventId: string;
  summaryMarkdown: string;
}): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(input.eventId).success) {
    return { ok: false, message: "Invalid event ID." };
  }

  try {
    const ctx = await requireClubPermission("reports:generate");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const validEvent = await verifyClubRecord(
      supabase,
      "events",
      input.eventId,
      ctx.activeClub.id
    );
    if (!validEvent) {
      return { ok: false, message: "Event not found in active club." };
    }

    const [{ data: tasks }, { data: blockers }] = await Promise.all([
      supabase
        .from("tasks")
        .select("id, title, status, due_date")
        .eq("club_id", ctx.activeClub.id)
        .eq("event_id", input.eventId),
      supabase
        .from("blockers")
        .select("status, urgency")
        .eq("club_id", ctx.activeClub.id)
        .eq("event_id", input.eventId),
    ]);

    const health = computeEventHealth(tasks ?? [], blockers ?? []);

    const { error } = await supabase.from("event_reports").insert({
      club_id: ctx.activeClub.id,
      event_id: input.eventId,
      generated_by: ctx.activeMembership.id,
      health_status: health.healthStatus,
      metrics: {
        totalTasks: health.totalTasks,
        completedTasks: health.completedTasks,
        pendingTasks: health.pendingTasks,
        overdueTasks: health.overdueTasks,
        unresolvedBlockers: health.unresolvedBlockers,
        completionPercentage: health.completionPercentage,
      },
      summary_markdown: input.summaryMarkdown,
      is_ai_generated: true,
    });

    if (error) return { ok: false, message: error.message };

    revalidatePath("/reports");
    return { ok: true, message: "Saved AI event summary to Reports." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
