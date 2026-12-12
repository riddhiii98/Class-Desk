"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireClubPermission } from "@/lib/auth/guards";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { logClubActivity } from "@/lib/services/activity";
import { buildDeterministicEventReportMarkdown } from "@/lib/services/report-builder";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { TaskPriority } from "@/lib/supabase/types";
import { TASK_PRIORITIES } from "@/lib/validation/workspace";
import type { ActionResult } from "@/actions/auth";

const templateSchema = z.object({
  name: z.string().trim().min(2, "Template name is required.").max(100),
  category: z.string().trim().min(2).max(50).default("General"),
  description: z.string().trim().max(500).optional().default(""),
  checklistLines: z.string().max(3000).optional().default(""),
  taskLines: z.string().max(3000).optional().default(""),
});

const instantiateTemplateSchema = z.object({
  templateId: z.string().uuid("Select a valid template."),
  startsAt: z.string().min(1, "Start date & time is required."),
  venue: z.string().trim().max(120).optional().default(""),
});

export async function generateEventReportAction(
  eventId: string
): Promise<ActionResult & { reportId?: string }> {
  try {
    const ctx = await requireClubPermission("reports:generate");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const clubId = ctx.activeClub.id;
    const [{ data: event }, { data: tasks }, { data: blockers }, members] =
      await Promise.all([
        supabase
          .from("events")
          .select("*")
          .eq("id", eventId)
          .eq("club_id", clubId)
          .maybeSingle(),
        supabase
          .from("tasks")
          .select("*")
          .eq("event_id", eventId)
          .eq("club_id", clubId),
        supabase
          .from("blockers")
          .select("*")
          .eq("event_id", eventId)
          .eq("club_id", clubId),
        fetchClubMembersWithProfiles(supabase, clubId),
      ]);

    if (!event) {
      return { ok: false, message: "Event not found in active club." };
    }

    const memberMap = new Map(members.map((m) => [m.id, m.fullName]));
    const reportTasks = (tasks ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      due_date: t.due_date,
      assigneeName: t.assignee_id
        ? memberMap.get(t.assignee_id) ?? "Member"
        : "Unassigned",
    }));

    const { health, markdown } = buildDeterministicEventReportMarkdown({
      clubName: ctx.activeClub.name,
      event,
      tasks: reportTasks,
      blockers: blockers ?? [],
    });

    const { data: saved, error } = await supabase
      .from("event_reports")
      .insert({
        club_id: clubId,
        event_id: event.id,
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
        summary_markdown: markdown,
        is_ai_generated: false,
      })
      .select("id")
      .single();

    if (error || !saved) {
      return {
        ok: false,
        message: error?.message ?? "Failed to save event report.",
      };
    }

    await logClubActivity({
      supabase,
      clubId,
      actorId: ctx.activeMembership.id,
      action: "report.generated",
      entityType: "event",
      entityId: event.id,
      summary: `Generated progress report for "${event.title}"`,
    });

    revalidatePath("/reports");
    return { ok: true, reportId: saved.id, message: "Event report generated." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function deleteEventReportAction(
  reportId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireClubPermission("reports:generate");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { error } = await supabase
      .from("event_reports")
      .delete()
      .eq("id", reportId)
      .eq("club_id", ctx.activeClub.id);

    if (error) return { ok: false, message: error.message };

    revalidatePath("/reports");
    return { ok: true, message: "Report removed." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function createEventTemplateAction(
  input: z.input<typeof templateSchema>
): Promise<ActionResult> {
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid template details.",
    };
  }

  try {
    const ctx = await requireClubPermission("events:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const defaultChecklist = parsed.data.checklistLines
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    const defaultTasks = parsed.data.taskLines
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((title) => ({ title, priority: "medium" as TaskPriority }));

    const { error } = await supabase.from("event_templates").insert({
      club_id: ctx.activeClub.id,
      name: parsed.data.name,
      category: parsed.data.category,
      description: parsed.data.description || null,
      default_checklist: defaultChecklist,
      default_tasks: defaultTasks,
      created_by: ctx.user.id,
    });

    if (error) return { ok: false, message: error.message };

    revalidatePath("/reports");
    revalidatePath("/events/new");
    return { ok: true, message: "Event template saved." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function instantiateEventFromTemplateAction(
  input: z.input<typeof instantiateTemplateSchema>
): Promise<ActionResult & { eventId?: string }> {
  const parsed = instantiateTemplateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid template selection.",
    };
  }

  try {
    const ctx = await requireClubPermission("events:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { data: template } = await supabase
      .from("event_templates")
      .select("*")
      .eq("id", parsed.data.templateId)
      .maybeSingle();

    if (
      !template ||
      (template.club_id !== null && template.club_id !== ctx.activeClub.id)
    ) {
      return { ok: false, message: "Template not found." };
    }

    const checklistArr = Array.isArray(template.default_checklist)
      ? template.default_checklist
          .filter((item): item is string => typeof item === "string")
          .map((label) => ({
            id: crypto.randomUUID(),
            label,
            done: false,
          }))
      : [];

    const { data: createdEvent, error } = await supabase
      .from("events")
      .insert({
        club_id: ctx.activeClub.id,
        title: template.name,
        description: template.description,
        category: template.category,
        starts_at: new Date(parsed.data.startsAt).toISOString(),
        venue: parsed.data.venue || null,
        organizer_id: ctx.activeMembership.id,
        status: "planning",
        checklist: checklistArr,
        created_by: ctx.activeMembership.id,
      })
      .select("id")
      .single();

    if (error || !createdEvent) {
      return {
        ok: false,
        message: error?.message ?? "Failed to instantiate event.",
      };
    }

    const rawTasks = Array.isArray(template.default_tasks)
      ? template.default_tasks
      : [];
    const tasksToInsert = rawTasks
      .filter(
        (t): t is { title: string; priority?: string } =>
          typeof t === "object" &&
          t !== null &&
          "title" in t &&
          typeof (t as { title: unknown }).title === "string"
      )
      .map((t) => ({
        club_id: ctx.activeClub.id,
        event_id: createdEvent.id,
        created_by: ctx.activeMembership.id,
        title: t.title,
        priority: TASK_PRIORITIES.includes(t.priority as TaskPriority)
          ? (t.priority as TaskPriority)
          : ("medium" as TaskPriority),
        status: "pending" as const,
      }));

    if (tasksToInsert.length > 0) {
      await supabase.from("tasks").insert(tasksToInsert);
    }

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "event.created_from_template",
      entityType: "event",
      entityId: createdEvent.id,
      summary: `Created event "${template.name}" from template`,
    });

    revalidatePath("/events");
    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    return {
      ok: true,
      eventId: createdEvent.id,
      message: "Event created from template.",
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
