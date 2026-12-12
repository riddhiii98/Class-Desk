import type { SupabaseClient } from "@supabase/supabase-js";
import { dispatchNotification } from "@/lib/services/activity";
import type { Database } from "@/lib/supabase/types";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  notificationPreferencesSchema,
  type NotificationPreferences,
} from "@/lib/validation/productivity";

export function parseNotificationPreferences(
  raw: unknown
): NotificationPreferences {
  const parsed = notificationPreferencesSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_NOTIFICATION_PREFERENCES;
}

/**
 * Pure helper computing which tasks qualify for approaching-deadline or overdue reminders.
 */
export function evaluateTaskReminders(
  tasks: readonly {
    id: string;
    title: string;
    status: string;
    due_date: string | null;
  }[],
  now: Date = new Date(),
  windowHours: number = 24
): {
  kind: "deadline_soon" | "task_overdue";
  taskId: string;
  taskTitle: string;
  dueDate: string;
  dedupeKey: string;
}[] {
  const dayKey = now.toISOString().slice(0, 10);
  const nowMs = now.getTime();
  const windowMs = windowHours * 60 * 60 * 1000;
  const results: {
    kind: "deadline_soon" | "task_overdue";
    taskId: string;
    taskTitle: string;
    dueDate: string;
    dedupeKey: string;
  }[] = [];

  for (const task of tasks) {
    if (task.status === "completed" || !task.due_date) continue;
    const dueMs = new Date(task.due_date).getTime();
    if (Number.isNaN(dueMs)) continue;

    if (dueMs < nowMs) {
      results.push({
        kind: "task_overdue",
        taskId: task.id,
        taskTitle: task.title,
        dueDate: task.due_date,
        dedupeKey: `task-overdue:${task.id}:${dayKey}`,
      });
    } else if (dueMs - nowMs <= windowMs) {
      results.push({
        kind: "deadline_soon",
        taskId: task.id,
        taskTitle: task.title,
        dueDate: task.due_date,
        dedupeKey: `deadline-soon:${task.id}:${dayKey}`,
      });
    }
  }

  return results;
}

/**
 * Sync deduplicated approaching/overdue deadline alerts for the current club member.
 */
export async function syncDeadlineNotificationsForMember({
  supabase,
  clubId,
  userId,
  memberId,
  preferences,
}: {
  supabase: SupabaseClient<Database>;
  clubId: string;
  userId: string;
  memberId: string;
  preferences: NotificationPreferences;
}) {
  if (!preferences.deadline_reminder) return 0;

  const { data: tasks } = await supabase
    .from("tasks")
    .select("id, title, status, due_date")
    .eq("club_id", clubId)
    .eq("assignee_id", memberId)
    .neq("status", "completed")
    .not("due_date", "is", null);

  const reminders = evaluateTaskReminders(tasks ?? []);
  for (const item of reminders) {
    await dispatchNotification({
      supabase,
      clubId,
      userId,
      type: item.kind,
      title:
        item.kind === "task_overdue"
          ? "Overdue Task Reminder"
          : "Upcoming Task Deadline",
      message:
        item.kind === "task_overdue"
          ? `"${item.taskTitle}" is past its deadline.`
          : `"${item.taskTitle}" is due within 24 hours.`,
      entityType: "task",
      entityId: item.taskId,
      dedupeKey: item.dedupeKey,
    });
  }

  return reminders.length;
}
