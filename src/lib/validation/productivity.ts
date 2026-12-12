import { z } from "zod";

export const ANNOUNCEMENT_PRIORITIES = ["normal", "important", "urgent"] as const;

export const announcementSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters.").max(140),
  body: z.string().trim().min(5, "Announcement content is required.").max(4000),
  priority: z.enum(ANNOUNCEMENT_PRIORITIES).default("normal"),
  eventId: z.string().uuid().or(z.literal("")).optional().default(""),
  pinned: z.boolean().default(false),
});

export const notificationPreferencesSchema = z.object({
  task_assigned: z.boolean(),
  deadline_reminder: z.boolean(),
  blocker_updates: z.boolean(),
  announcements: z.boolean(),
});

export type NotificationPreferences = z.infer<
  typeof notificationPreferencesSchema
>;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  task_assigned: true,
  deadline_reminder: true,
  blocker_updates: true,
  announcements: true,
};
