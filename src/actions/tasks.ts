"use server";

import { revalidatePath } from "next/cache";
import { verifyClubRecord } from "@/lib/auth/club-scope";
import { requireClubContext, requireClubPermission } from "@/lib/auth/guards";
import { hasPermission } from "@/lib/constants/roles";
import { dispatchNotification, logClubActivity } from "@/lib/services/activity";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { TaskStatus } from "@/lib/supabase/types";
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
  TASK_STATUSES,
  taskCommentSchema,
  taskSchema,
} from "@/lib/validation/workspace";
import type { ActionResult } from "@/actions/auth";
import type { z } from "zod";

export async function createTaskAction(
  input: z.input<typeof taskSchema>
): Promise<ActionResult & { taskId?: string }> {
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid task data.",
    };
  }

  try {
    const ctx = await requireClubPermission("tasks:assign");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const [validEvent, validTeam, validAssignee] = await Promise.all([
      verifyClubRecord(supabase, "events", parsed.data.eventId, ctx.activeClub.id),
      verifyClubRecord(supabase, "teams", parsed.data.teamId, ctx.activeClub.id),
      verifyClubRecord(
        supabase,
        "club_members",
        parsed.data.assigneeId,
        ctx.activeClub.id
      ),
    ]);
    if (!validEvent || !validTeam || !validAssignee) {
      return {
        ok: false,
        message: "Event, team, or owner does not belong to the active club.",
      };
    }

    const completedAt =
      parsed.data.status === "completed" ? new Date().toISOString() : null;

    const { data: created, error } = await supabase
      .from("tasks")
      .insert({
        club_id: ctx.activeClub.id,
        event_id: parsed.data.eventId || null,
        team_id: parsed.data.teamId || null,
        assignee_id: parsed.data.assigneeId || null,
        created_by: ctx.activeMembership.id,
        title: parsed.data.title,
        description: parsed.data.description || null,
        priority: parsed.data.priority,
        status: parsed.data.status,
        start_date: parsed.data.startDate || null,
        due_date: parsed.data.dueDate
          ? new Date(parsed.data.dueDate).toISOString()
          : null,
        completed_at: completedAt,
      })
      .select("id")
      .single();

    if (error || !created) {
      return { ok: false, message: error?.message ?? "Failed to create task." };
    }

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "task.created",
      entityType: "task",
      entityId: created.id,
      summary: `Created task "${parsed.data.title}"`,
    });

    if (parsed.data.assigneeId) {
      const { data: assignee } = await supabase
        .from("club_members")
        .select("user_id")
        .eq("id", parsed.data.assigneeId)
        .eq("club_id", ctx.activeClub.id)
        .maybeSingle();

      if (assignee && assignee.user_id !== ctx.user.id) {
        await dispatchNotification({
          supabase,
          clubId: ctx.activeClub.id,
          userId: assignee.user_id,
          type: "task_assigned",
          title: "New Task Assigned",
          message: `You were assigned "${parsed.data.title}"`,
          entityType: "task",
          entityId: created.id,
          dedupeKey: `task-assigned:${created.id}:${assignee.user_id}`,
        });
      }
    }

    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    revalidatePath("/calendar");
    if (parsed.data.eventId) revalidatePath(`/events/${parsed.data.eventId}`);
    return { ok: true, taskId: created.id, message: "Task created." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function updateTaskAction(
  taskId: string,
  input: z.input<typeof taskSchema>
): Promise<ActionResult> {
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid task data.",
    };
  }

  try {
    const ctx = await requireClubPermission("tasks:assign");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { data: existing } = await supabase
      .from("tasks")
      .select("title, due_date, assignee_id, status, event_id")
      .eq("id", taskId)
      .eq("club_id", ctx.activeClub.id)
      .maybeSingle();

    if (!existing) return { ok: false, message: "Task not found." };

    const [validEvent, validTeam, validAssignee] = await Promise.all([
      verifyClubRecord(supabase, "events", parsed.data.eventId, ctx.activeClub.id),
      verifyClubRecord(supabase, "teams", parsed.data.teamId, ctx.activeClub.id),
      verifyClubRecord(
        supabase,
        "club_members",
        parsed.data.assigneeId,
        ctx.activeClub.id
      ),
    ]);
    if (!validEvent || !validTeam || !validAssignee) {
      return {
        ok: false,
        message: "Event, team, or owner does not belong to the active club.",
      };
    }

    const nextDue = parsed.data.dueDate
      ? new Date(parsed.data.dueDate).toISOString()
      : null;

    const { error } = await supabase
      .from("tasks")
      .update({
        title: parsed.data.title,
        description: parsed.data.description || null,
        event_id: parsed.data.eventId || null,
        team_id: parsed.data.teamId || null,
        assignee_id: parsed.data.assigneeId || null,
        priority: parsed.data.priority,
        status: parsed.data.status,
        start_date: parsed.data.startDate || null,
        due_date: nextDue,
        completed_at:
          parsed.data.status === "completed" ? new Date().toISOString() : null,
      })
      .eq("id", taskId)
      .eq("club_id", ctx.activeClub.id);

    if (error) return { ok: false, message: error.message };

    if (existing.due_date !== nextDue) {
      await logClubActivity({
        supabase,
        clubId: ctx.activeClub.id,
        actorId: ctx.activeMembership.id,
        action: "task.deadline_changed",
        entityType: "task",
        entityId: taskId,
        summary: `Updated deadline on "${parsed.data.title}"`,
      });
    } else if (
      existing.status !== parsed.data.status &&
      parsed.data.status === "completed"
    ) {
      await logClubActivity({
        supabase,
        clubId: ctx.activeClub.id,
        actorId: ctx.activeMembership.id,
        action: "task.completed",
        entityType: "task",
        entityId: taskId,
        summary: `Completed task "${parsed.data.title}"`,
      });
    } else {
      await logClubActivity({
        supabase,
        clubId: ctx.activeClub.id,
        actorId: ctx.activeMembership.id,
        action: "task.updated",
        entityType: "task",
        entityId: taskId,
        summary: `Updated task "${parsed.data.title}"`,
      });
    }

    revalidatePath("/tasks");
    revalidatePath(`/tasks/${taskId}`);
    revalidatePath("/dashboard");
    revalidatePath("/calendar");
    if (existing.event_id) revalidatePath(`/events/${existing.event_id}`);
    if (parsed.data.eventId) revalidatePath(`/events/${parsed.data.eventId}`);
    return { ok: true, message: "Task updated." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function updateTaskStatusAction(
  taskId: string,
  status: TaskStatus
): Promise<ActionResult> {
  if (!TASK_STATUSES.includes(status)) {
    return { ok: false, message: "Invalid task status." };
  }

  try {
    const ctx = await requireClubContext();
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { data: existing } = await supabase
      .from("tasks")
      .select("id, title, assignee_id, event_id, status")
      .eq("id", taskId)
      .eq("club_id", ctx.activeClub.id)
      .maybeSingle();

    if (!existing) return { ok: false, message: "Task not found." };

    const canAssign = hasPermission(ctx.activeMembership.role, "tasks:assign");
    const isAssignee = existing.assignee_id === ctx.activeMembership.id;

    if (!canAssign && !isAssignee) {
      return {
        ok: false,
        message: "Only task owners or team leads can update this task status.",
      };
    }

    const { error } = await supabase
      .from("tasks")
      .update({
        status,
        completed_at: status === "completed" ? new Date().toISOString() : null,
      })
      .eq("id", taskId)
      .eq("club_id", ctx.activeClub.id);

    if (error) return { ok: false, message: error.message };

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: status === "completed" ? "task.completed" : "task.status_changed",
      entityType: "task",
      entityId: taskId,
      summary:
        status === "completed"
          ? `Completed task "${existing.title}"`
          : `Moved "${existing.title}" to ${status.replace("_", " ")}`,
    });

    revalidatePath("/tasks");
    revalidatePath(`/tasks/${taskId}`);
    revalidatePath("/dashboard");
    if (existing.event_id) revalidatePath(`/events/${existing.event_id}`);
    return { ok: true, message: "Task status updated." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function deleteTaskAction(taskId: string): Promise<ActionResult> {
  try {
    const ctx = await requireClubPermission("tasks:assign");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { data: existing } = await supabase
      .from("tasks")
      .select("title, event_id")
      .eq("id", taskId)
      .eq("club_id", ctx.activeClub.id)
      .maybeSingle();

    const { error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", taskId)
      .eq("club_id", ctx.activeClub.id);

    if (error) return { ok: false, message: error.message };

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "task.deleted",
      entityType: "task",
      entityId: taskId,
      summary: `Deleted task "${existing?.title ?? "Untitled"}"`,
    });

    revalidatePath("/tasks");
    revalidatePath("/dashboard");
    if (existing?.event_id) revalidatePath(`/events/${existing.event_id}`);
    return { ok: true, message: "Task deleted." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function addTaskCommentAction(input: {
  taskId: string;
  body: string;
}): Promise<ActionResult> {
  const parsed = taskCommentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid comment.",
    };
  }

  try {
    const ctx = await requireClubContext();
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { data: task } = await supabase
      .from("tasks")
      .select("id, title")
      .eq("id", parsed.data.taskId)
      .eq("club_id", ctx.activeClub.id)
      .maybeSingle();

    if (!task) return { ok: false, message: "Task not found in active club." };

    const { error } = await supabase.from("task_comments").insert({
      club_id: ctx.activeClub.id,
      task_id: task.id,
      author_id: ctx.activeMembership.id,
      body: parsed.data.body,
    });

    if (error) return { ok: false, message: error.message };

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "task.commented",
      entityType: "task",
      entityId: task.id,
      summary: `Commented on "${task.title}"`,
    });

    revalidatePath(`/tasks/${task.id}`);
    return { ok: true, message: "Comment added." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to add comment.",
    };
  }
}

export async function uploadTaskAttachmentAction(
  taskId: string,
  formData: FormData
): Promise<ActionResult> {
  try {
    const ctx = await requireClubContext();
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Please select a non-empty file." };
    }

    if (file.size > MAX_ATTACHMENT_BYTES) {
      return { ok: false, message: "File exceeds the 25 MB upload limit." };
    }

    if (
      !ALLOWED_ATTACHMENT_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number]
      )
    ) {
      return {
        ok: false,
        message: "Unsupported file type. Upload PDF, image, CSV, TXT, DOCX, or XLSX.",
      };
    }

    const { data: task } = await supabase
      .from("tasks")
      .select("id, title")
      .eq("id", taskId)
      .eq("club_id", ctx.activeClub.id)
      .maybeSingle();

    if (!task) return { ok: false, message: "Task not found." };

    const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${ctx.activeClub.id}/${task.id}/${Date.now()}-${safeFileName}`;

    const { error: uploadError } = await supabase.storage
      .from("task-attachments")
      .upload(storagePath, file, { contentType: file.type, upsert: false });

    if (uploadError) {
      return { ok: false, message: uploadError.message };
    }

    const { error: dbError } = await supabase.from("task_attachments").insert({
      club_id: ctx.activeClub.id,
      task_id: task.id,
      uploaded_by: ctx.activeMembership.id,
      file_name: file.name,
      storage_path: storagePath,
      mime_type: file.type,
      size_bytes: file.size,
    });

    if (dbError) {
      return { ok: false, message: dbError.message };
    }

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "task.attachment_uploaded",
      entityType: "task",
      entityId: task.id,
      summary: `Attached "${file.name}" to "${task.title}"`,
    });

    revalidatePath(`/tasks/${task.id}`);
    return { ok: true, message: "Attachment uploaded." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Upload failed.",
    };
  }
}
