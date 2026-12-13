import { NextResponse } from "next/server";
import { AuthorizationError, requireClubPermission } from "@/lib/auth/guards";
import {
  buildRuleBasedBlockerAdvice,
  buildRuleBasedEventPlan,
  buildRuleBasedEventSummary,
  buildRuleBasedTaskBreakdown,
  buildRuleBasedWeeklySummary,
} from "@/lib/ai/deterministic-assistant";
import {
  AiProviderError,
  generateStructuredAiJson,
} from "@/lib/ai/provider";
import {
  aiBlockerAssistantResponseSchema,
  aiEventPlanResponseSchema,
  aiNarrativeSummaryResponseSchema,
  aiRequestSchema,
  aiTaskBreakdownResponseSchema,
} from "@/lib/ai/schemas";
import { getEnvironmentStatus } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import { computeEventHealth } from "@/lib/services/event-health";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const ctx = await requireClubPermission("ai:use");
    const rate = checkRateLimit(`ai:${ctx.user.id}`, 15, 60_000);

    if (!rate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          code: "RATE_LIMITED",
          message: `Too many AI requests. Retry in ${rate.retryAfterSeconds}s.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const json = await request.json().catch(() => null);
    const parsed = aiRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_REQUEST",
          message: parsed.error.issues[0]?.message ?? "Invalid AI payload.",
        },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { ok: false, code: "UNCONFIGURED", message: "Database not configured." },
        { status: 503 }
      );
    }

    const env = getEnvironmentStatus();
    const clubId = ctx.activeClub.id;
    const payload = parsed.data;

    if (payload.mode === "event_planner") {
      if (!env.aiConfigured) {
        return NextResponse.json({
          ok: true,
          mode: payload.mode,
          engine: "rule-based",
          suggestion: buildRuleBasedEventPlan({
            eventName: payload.eventName,
            eventDescription: payload.eventDescription,
            category: payload.category,
          }),
        });
      }

      const suggestion = await generateStructuredAiJson({
        systemPrompt:
          "You are CLUB DESK AI, helping college club team leaders plan structured events. Return ONLY valid JSON matching { checklist: string[], tasks: [{ title, description, priority: 'low'|'medium'|'high'|'urgent', suggestedResponsibility, daysBeforeEvent: number }] }.",
        userPrompt: `Club: ${ctx.activeClub.name}\nEvent Name: ${payload.eventName}\nCategory: ${payload.category}\nEvent Date: ${payload.eventDate}\nDescription: ${payload.eventDescription}`,
        schema: aiEventPlanResponseSchema,
      });

      return NextResponse.json({
        ok: true,
        mode: payload.mode,
        engine: "llm",
        suggestion,
      });
    }

    if (payload.mode === "task_breakdown") {
      if (!env.aiConfigured) {
        return NextResponse.json({
          ok: true,
          mode: payload.mode,
          engine: "rule-based",
          suggestion: buildRuleBasedTaskBreakdown({
            responsibility: payload.responsibility,
          }),
        });
      }

      const suggestion = await generateStructuredAiJson({
        systemPrompt:
          "You are CLUB DESK AI. Break down a large college club responsibility into 3-8 actionable subtasks. Return ONLY valid JSON matching { subtasks: [{ title, description, priority: 'low'|'medium'|'high'|'urgent' }] }.",
        userPrompt: `Club: ${ctx.activeClub.name}\nResponsibility to break down: ${payload.responsibility}`,
        schema: aiTaskBreakdownResponseSchema,
      });

      return NextResponse.json({
        ok: true,
        mode: payload.mode,
        engine: "llm",
        suggestion,
      });
    }

    if (payload.mode === "blocker_assistant") {
      const { data: blockers } = await supabase
        .from("blockers")
        .select("title, description, urgency, status")
        .eq("club_id", clubId)
        .neq("status", "resolved")
        .order("created_at", { ascending: false })
        .limit(15);

      const openBlockers = blockers ?? [];
      if (openBlockers.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            code: "NO_OPEN_BLOCKERS",
            message: "There are no unresolved blockers in your club right now.",
          },
          { status: 400 }
        );
      }

      if (!env.aiConfigured) {
        return NextResponse.json({
          ok: true,
          mode: payload.mode,
          engine: "rule-based",
          suggestion: buildRuleBasedBlockerAdvice(
            ctx.activeClub.name,
            openBlockers
          ),
        });
      }

      const suggestion = await generateStructuredAiJson({
        systemPrompt:
          "You are CLUB DESK AI. Summarize open blockers and propose practical next steps for student club leads. Return ONLY valid JSON matching { overview: string, recommendations: [{ blockerTitle, suggestedNextSteps: string[] }] }.",
        userPrompt: `Club: ${ctx.activeClub.name}\nOpen Blockers:\n${JSON.stringify(openBlockers, null, 2)}`,
        schema: aiBlockerAssistantResponseSchema,
      });

      return NextResponse.json({
        ok: true,
        mode: payload.mode,
        engine: "llm",
        suggestion,
      });
    }

    if (payload.mode === "event_summary") {
      const [{ data: event }, { data: tasks }, { data: blockers }] =
        await Promise.all([
          supabase
            .from("events")
            .select("id, title, starts_at, venue, status")
            .eq("id", payload.eventId)
            .eq("club_id", clubId)
            .maybeSingle(),
          supabase
            .from("tasks")
            .select("id, title, status, priority, due_date")
            .eq("event_id", payload.eventId)
            .eq("club_id", clubId),
          supabase
            .from("blockers")
            .select("title, urgency, status")
            .eq("event_id", payload.eventId)
            .eq("club_id", clubId),
        ]);

      if (!event) {
        return NextResponse.json(
          { ok: false, code: "NOT_FOUND", message: "Event not found." },
          { status: 404 }
        );
      }

      const health = computeEventHealth(tasks ?? [], blockers ?? []);

      if (!env.aiConfigured) {
        return NextResponse.json({
          ok: true,
          mode: payload.mode,
          engine: "rule-based",
          health,
          suggestion: buildRuleBasedEventSummary({
            event,
            health,
            tasks: tasks ?? [],
            blockers: blockers ?? [],
          }),
        });
      }

      const suggestion = await generateStructuredAiJson({
        systemPrompt:
          "You are CLUB DESK AI. Write a concise, accurate event progress summary based strictly on the provided metrics, completed/pending/overdue tasks, and blockers. Return ONLY valid JSON matching { headline, summaryMarkdown, recommendedActions: string[] }.",
        userPrompt: `Event: ${JSON.stringify(event)}\nHealth Metrics: ${JSON.stringify(health)}\nTasks: ${JSON.stringify(tasks ?? [])}\nBlockers: ${JSON.stringify(blockers ?? [])}`,
        schema: aiNarrativeSummaryResponseSchema,
      });

      return NextResponse.json({
        ok: true,
        mode: payload.mode,
        engine: "llm",
        suggestion,
        health,
      });
    }

    // weekly_summary
    const sevenDaysAgo = new Date(
      Date.now() - 7 * 24 * 60 * 60 * 1000
    ).toISOString();
    const [{ data: recentLogs }, { data: upcomingEvents }, { data: openBlockers }] =
      await Promise.all([
        supabase
          .from("activity_logs")
          .select("action, summary, created_at")
          .eq("club_id", clubId)
          .gte("created_at", sevenDaysAgo)
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("events")
          .select("title, starts_at, status")
          .eq("club_id", clubId)
          .gte("starts_at", new Date().toISOString())
          .order("starts_at", { ascending: true })
          .limit(10),
        supabase
          .from("blockers")
          .select("title, urgency, status")
          .eq("club_id", clubId)
          .neq("status", "resolved")
          .limit(10),
      ]);

    if (!env.aiConfigured) {
      return NextResponse.json({
        ok: true,
        mode: payload.mode,
        engine: "rule-based",
        suggestion: buildRuleBasedWeeklySummary({
          clubName: ctx.activeClub.name,
          recentLogs: recentLogs ?? [],
          upcomingEvents: upcomingEvents ?? [],
          openBlockers: openBlockers ?? [],
        }),
      });
    }

    const suggestion = await generateStructuredAiJson({
      systemPrompt:
        "You are CLUB DESK AI. Create an accurate weekly overview of club activity, upcoming events, and unresolved blockers. Return ONLY valid JSON matching { headline, summaryMarkdown, recommendedActions: string[] }.",
      userPrompt: `Club: ${ctx.activeClub.name}\nLast 7 Days Activity: ${JSON.stringify(recentLogs ?? [])}\nUpcoming Events: ${JSON.stringify(upcomingEvents ?? [])}\nOpen Blockers: ${JSON.stringify(openBlockers ?? [])}`,
      schema: aiNarrativeSummaryResponseSchema,
    });

    return NextResponse.json({
      ok: true,
      mode: payload.mode,
      engine: "llm",
      suggestion,
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      const status =
        err.code === "UNAUTHENTICATED"
          ? 401
          : err.code === "FORBIDDEN"
            ? 403
            : 503;
      return NextResponse.json(
        { ok: false, code: err.code, message: err.message },
        { status }
      );
    }
    if (err instanceof AiProviderError) {
      return NextResponse.json(
        { ok: false, code: "AI_PROVIDER_ERROR", message: err.message },
        { status: 502 }
      );
    }
    return NextResponse.json(
      { ok: false, code: "INTERNAL_ERROR", message: "Unexpected AI error." },
      { status: 500 }
    );
  }
}
