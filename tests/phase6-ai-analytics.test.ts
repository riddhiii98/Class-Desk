import { beforeEach, describe, expect, it } from "vitest";
import {
  buildRuleBasedBlockerAdvice,
  buildRuleBasedEventPlan,
  buildRuleBasedEventSummary,
  buildRuleBasedTaskBreakdown,
  buildRuleBasedWeeklySummary,
} from "@/lib/ai/deterministic-assistant";
import {
  AiConfigurationError,
  generateStructuredAiJson,
} from "@/lib/ai/provider";
import { computeEventHealth } from "@/lib/services/event-health";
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

  it("generates schema-valid results across all 5 rule-based assistant modes", () => {
    const plan = buildRuleBasedEventPlan({
      eventName: "Campus Hackathon",
      eventDescription: "24-hour coding hackathon with sponsors and judges",
      category: "Hackathon",
    });
    expect(aiEventPlanResponseSchema.safeParse(plan).success).toBe(true);

    const breakdown = buildRuleBasedTaskBreakdown({
      responsibility: "Coordinate venue booking and print badges and confirm speakers",
    });
    expect(aiTaskBreakdownResponseSchema.safeParse(breakdown).success).toBe(true);

    const blockerAdvice = buildRuleBasedBlockerAdvice("Nova Makers Club", [
      {
        title: "Dean approval pending",
        description: "Need advisor sign-off",
        urgency: "critical",
        status: "open",
      },
    ]);
    expect(aiBlockerAssistantResponseSchema.safeParse(blockerAdvice).success).toBe(
      true
    );

    const health = computeEventHealth(
      [{ status: "completed", due_date: null }],
      []
    );
    const evSummary = buildRuleBasedEventSummary({
      event: {
        title: "Demo Event",
        starts_at: "2026-12-20T10:00:00Z",
        venue: "Hall A",
        status: "active",
      },
      health,
      tasks: [{ title: "Setup", status: "completed", priority: "high" }],
      blockers: [],
    });
    expect(aiNarrativeSummaryResponseSchema.safeParse(evSummary).success).toBe(
      true
    );

    const weekly = buildRuleBasedWeeklySummary({
      clubName: "Nova Makers Club",
      recentLogs: [{ summary: "Created event" }],
      upcomingEvents: [
        {
          title: "Workshop",
          starts_at: "2026-12-22T10:00:00Z",
          status: "planning",
        },
      ],
      openBlockers: [],
    });
    expect(aiNarrativeSummaryResponseSchema.safeParse(weekly).success).toBe(true);
  });
});
