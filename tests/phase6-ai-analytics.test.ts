import { beforeEach, describe, expect, it } from "vitest";
import {
  AiConfigurationError,
  generateStructuredAiJson,
} from "@/lib/ai/provider";
import {
  aiBlockerAssistantResponseSchema,
  aiEventPlanResponseSchema,
  aiNarrativeSummaryResponseSchema,
  aiRequestSchema,
  aiTaskBreakdownResponseSchema,
} from "@/lib/ai/schemas";
import { checkRateLimit, resetRateLimiter } from "@/lib/rate-limit";

describe("Phase 6 Rate Limiter & AI Guardrails", () => {
  beforeEach(() => {
    resetRateLimiter();
  });

  it("enforces sliding-window rate limits and resets after window", () => {
    const t0 = 1_700_000_000_000;
    expect(checkRateLimit("user:1", 2, 60_000, t0).allowed).toBe(true);
    expect(checkRateLimit("user:1", 2, 60_000, t0 + 1000).allowed).toBe(true);

    const blocked = checkRateLimit("user:1", 2, 60_000, t0 + 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    const afterWindow = checkRateLimit("user:1", 2, 60_000, t0 + 61_000);
    expect(afterWindow.allowed).toBe(true);
  });

  it("validates AI requests and structured LLM responses with Zod", () => {
    expect(
      aiRequestSchema.safeParse({
        mode: "event_planner",
        eventName: "Spring Hackathon",
        eventDescription: "24-hour student coding marathon",
        eventDate: "2027-02-15T09:00",
        category: "Technical",
      }).success
    ).toBe(true);

    expect(
      aiEventPlanResponseSchema.safeParse({
        checklist: ["Book auditorium", "Publish registration form"],
        tasks: [
          {
            title: "Confirm mentor panel",
            priority: "high",
            suggestedResponsibility: "Technical Lead",
            daysBeforeEvent: 7,
          },
        ],
      }).success
    ).toBe(true);

    expect(
      aiTaskBreakdownResponseSchema.safeParse({
        subtasks: [{ title: "Draft sponsor deck", priority: "medium" }],
      }).success
    ).toBe(true);

    expect(
      aiBlockerAssistantResponseSchema.safeParse({
        overview: "1 critical blocker requires Dean sign-off.",
        recommendations: [
          {
            blockerTitle: "Venue Approval",
            suggestedNextSteps: ["Escalate form to Student Affairs"],
          },
        ],
      }).success
    ).toBe(true);

    expect(
      aiNarrativeSummaryResponseSchema.safeParse({
        headline: "Tech Summit On Track",
        summaryMarkdown: "14 of 18 tasks completed.",
        recommendedActions: ["Confirm sound check"],
      }).success
    ).toBe(true);
  });

  it("throws AiConfigurationError instead of returning fake responses when AI key is unset", async () => {
    const prevGemini = process.env.GEMINI_API_KEY;
    const prevOpenai = process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    await expect(
      generateStructuredAiJson({
        systemPrompt: "Return JSON",
        userPrompt: "Test",
        schema: aiTaskBreakdownResponseSchema,
      })
    ).rejects.toBeInstanceOf(AiConfigurationError);

    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
    if (prevOpenai !== undefined) process.env.OPENAI_API_KEY = prevOpenai;
  });
});
