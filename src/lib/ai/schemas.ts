import { z } from "zod";
import { TASK_PRIORITIES } from "@/lib/validation/workspace";

export const aiEventPlannerRequestSchema = z.object({
  mode: z.literal("event_planner"),
  eventName: z.string().trim().min(2).max(120),
  eventDescription: z.string().trim().min(5).max(1500),
  eventDate: z.string().min(1),
  category: z.string().trim().min(2).max(50),
});

export const aiTaskBreakdownRequestSchema = z.object({
  mode: z.literal("task_breakdown"),
  responsibility: z.string().trim().min(5).max(1500),
  eventId: z.string().uuid().or(z.literal("")).optional().default(""),
});

export const aiBlockerAssistantRequestSchema = z.object({
  mode: z.literal("blocker_assistant"),
});

export const aiEventSummaryRequestSchema = z.object({
  mode: z.literal("event_summary"),
  eventId: z.string().uuid("Select an event to summarize."),
});

export const aiWeeklySummaryRequestSchema = z.object({
  mode: z.literal("weekly_summary"),
});

export const aiRequestSchema = z.discriminatedUnion("mode", [
  aiEventPlannerRequestSchema,
  aiTaskBreakdownRequestSchema,
  aiBlockerAssistantRequestSchema,
  aiEventSummaryRequestSchema,
  aiWeeklySummaryRequestSchema,
]);

export const aiEventPlanResponseSchema = z.object({
  checklist: z.array(z.string().trim().min(2).max(160)).min(1).max(12),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(140),
        description: z.string().trim().max(500).default(""),
        priority: z.enum(TASK_PRIORITIES).default("medium"),
        suggestedResponsibility: z.string().trim().max(80).default("General"),
        daysBeforeEvent: z.number().int().min(0).max(90).default(3),
      })
    )
    .min(1)
    .max(12),
});

export const aiTaskBreakdownResponseSchema = z.object({
  subtasks: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(140),
        description: z.string().trim().max(500).default(""),
        priority: z.enum(TASK_PRIORITIES).default("medium"),
      })
    )
    .min(1)
    .max(10),
});

export const aiBlockerAssistantResponseSchema = z.object({
  overview: z.string().trim().min(5).max(1000),
  recommendations: z.array(
    z.object({
      blockerTitle: z.string().trim().min(2).max(160),
      suggestedNextSteps: z.array(z.string().trim().min(2).max(240)).min(1).max(4),
    })
  ),
});

export const aiNarrativeSummaryResponseSchema = z.object({
  headline: z.string().trim().min(3).max(200),
  summaryMarkdown: z.string().trim().min(10).max(4000),
  recommendedActions: z.array(z.string().trim().min(2).max(240)).max(6),
});

export type AiRequestPayload = z.infer<typeof aiRequestSchema>;
export type AiEventPlanSuggestion = z.infer<typeof aiEventPlanResponseSchema>;
export type AiTaskBreakdownSuggestion = z.infer<typeof aiTaskBreakdownResponseSchema>;
export type AiBlockerAssistantSuggestion = z.infer<typeof aiBlockerAssistantResponseSchema>;
export type AiNarrativeSummarySuggestion = z.infer<typeof aiNarrativeSummaryResponseSchema>;
