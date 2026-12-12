import { z } from "zod";
import { CLUB_ROLES } from "@/lib/constants/roles";

export const EVENT_STATUSES = [
  "planning",
  "active",
  "completed",
  "cancelled",
] as const;

export const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export const TASK_STATUSES = [
  "pending",
  "in_progress",
  "blocked",
  "completed",
] as const;

export const BLOCKER_URGENCIES = ["low", "medium", "high", "critical"] as const;
export const BLOCKER_STATUSES = [
  "open",
  "under_review",
  "in_progress",
  "resolved",
] as const;

export const checklistItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1).max(160),
  done: z.boolean(),
});

export const eventSchema = z
  .object({
    title: z.string().trim().min(2, "Event title must be at least 2 characters.").max(120),
    description: z.string().trim().max(2000).optional().default(""),
    category: z.string().trim().min(2).max(50).optional().default("General"),
    startsAt: z.string().min(1, "Start date and time is required."),
    endsAt: z.string().optional().default(""),
    venue: z.string().trim().max(120).optional().default(""),
    organizerId: z.string().uuid().or(z.literal("")).optional().default(""),
    status: z.enum(EVENT_STATUSES).default("planning"),
    teamIds: z.array(z.string().uuid()).optional().default([]),
    checklist: z.array(checklistItemSchema).optional().default([]),
  })
  .refine(
    (data) => {
      if (!data.endsAt) return true;
      return new Date(data.endsAt).getTime() >= new Date(data.startsAt).getTime();
    },
    {
      message: "End time must be after start time.",
      path: ["endsAt"],
    }
  );

export const taskSchema = z.object({
  title: z.string().trim().min(2, "Task title must be at least 2 characters.").max(140),
  description: z.string().trim().max(2000).optional().default(""),
  eventId: z.string().uuid().or(z.literal("")).optional().default(""),
  teamId: z.string().uuid().or(z.literal("")).optional().default(""),
  assigneeId: z.string().uuid().or(z.literal("")).optional().default(""),
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  status: z.enum(TASK_STATUSES).default("pending"),
  startDate: z.string().optional().default(""),
  dueDate: z.string().optional().default(""),
});

export const taskCommentSchema = z.object({
  taskId: z.string().uuid("Invalid task."),
  body: z.string().trim().min(1, "Comment cannot be empty.").max(1500),
});

export const teamSchema = z.object({
  name: z.string().trim().min(2, "Team name must be at least 2 characters.").max(80),
  description: z.string().trim().max(400).optional().default(""),
  leadMemberId: z.string().uuid().or(z.literal("")).optional().default(""),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Select a valid hex color.")
    .default("#2563EB"),
});

export const addMemberByEmailSchema = z.object({
  email: z.string().trim().email("Enter a valid member email."),
  role: z.enum(CLUB_ROLES).default("member"),
  title: z.string().trim().max(80).optional().default(""),
});

export const blockerCreateSchema = z.object({
  title: z.string().trim().min(2, "Blocker title must be at least 2 characters.").max(140),
  description: z.string().trim().min(5, "Please describe what is blocked.").max(2000),
  eventId: z.string().uuid().or(z.literal("")).optional().default(""),
  taskId: z.string().uuid().or(z.literal("")).optional().default(""),
  urgency: z.enum(BLOCKER_URGENCIES).default("medium"),
});

export const blockerUpdateSchema = z.object({
  blockerId: z.string().uuid("Invalid blocker ID."),
  status: z.enum(BLOCKER_STATUSES),
  ownerId: z.string().uuid().or(z.literal("")).optional().default(""),
  resolutionNotes: z.string().trim().max(2000).optional().default(""),
});

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
] as const;

export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
