import type {
  AiBlockerAssistantSuggestion,
  AiEventPlanSuggestion,
  AiNarrativeSummarySuggestion,
  AiTaskBreakdownSuggestion,
} from "@/lib/ai/schemas";
import type { EventHealthMetrics } from "@/lib/services/event-health";

export function buildRuleBasedEventPlan(input: {
  eventName: string;
  eventDescription: string;
  category: string;
}): AiEventPlanSuggestion {
  const lower = `${input.eventName} ${input.eventDescription} ${input.category}`.toLowerCase();
  const isHackathon = lower.includes("hack") || lower.includes("sprint");
  const isWorkshop = lower.includes("workshop") || lower.includes("seminar");
  const hasSponsors = lower.includes("sponsor") || lower.includes("prize");
  const hasSpeakers = lower.includes("speaker") || lower.includes("guest") || lower.includes("judge");

  const checklist: string[] = [
    `Confirm venue booking & room capacity for ${input.eventName}`,
    "Publish registration / RSVP form with deadline",
    "Verify projector, microphones, Wi-Fi, and power extension strips",
    "Prepare attendance check-in list and post-event feedback form",
  ];

  if (isHackathon) {
    checklist.push("Confirm overnight lab clearance & mentor desk schedule");
  }
  if (hasSponsors) {
    checklist.push("Finalize sponsor deliverables, booth space, and prize confirmations");
  }
  if (hasSpeakers) {
    checklist.push("Collect speaker/judge bios, slide decks, and arrival timings");
  }

  const tasks: AiEventPlanSuggestion["tasks"] = [
    {
      title: `Reserve venue & technical equipment for ${input.eventName}`,
      description: `Coordinate hall booking and AV check for ${input.category} session.`,
      priority: "high",
      suggestedResponsibility: "Logistics Lead",
      daysBeforeEvent: 10,
    },
    {
      title: `Design promotional poster & publish ${input.eventName} announcement`,
      description: "Create visual assets and share registration link across campus.",
      priority: "medium",
      suggestedResponsibility: "Design & Outreach Lead",
      daysBeforeEvent: 7,
    },
    {
      title: `Finalize participant roster & run dry-run check-in`,
      description: "Confirm volunteer duties 48 hours before event start.",
      priority: "high",
      suggestedResponsibility: "Team Leader",
      daysBeforeEvent: 2,
    },
  ];

  if (isHackathon) {
    tasks.push({
      title: "Prepare judging rubric, team kits & mentor slots",
      description: "Distribute evaluation sheets and assign hardware/software mentors.",
      priority: "urgent",
      suggestedResponsibility: "Technical Lead",
      daysBeforeEvent: 4,
    });
  } else if (isWorkshop) {
    tasks.push({
      title: "Test workshop starter repo / slides on auditorium screen",
      description: "Ensure attendees have prerequisites shared in advance.",
      priority: "medium",
      suggestedResponsibility: "Workshop Coordinator",
      daysBeforeEvent: 3,
    });
  }

  if (hasSponsors) {
    tasks.push({
      title: "Confirm sponsor MOU, branding banners & prize distribution",
      description: "Verify logo placement and invoice/budget sign-off.",
      priority: "high",
      suggestedResponsibility: "Sponsorship Lead",
      daysBeforeEvent: 6,
    });
  }

  return { checklist, tasks };
}

export function buildRuleBasedTaskBreakdown(input: {
  responsibility: string;
}): AiTaskBreakdownSuggestion {
  const clean = input.responsibility.trim();
  const clauses = clean
    .split(/\band\b|,|;|\n/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 6);

  if (clauses.length >= 2) {
    const subtasks: AiTaskBreakdownSuggestion["subtasks"] = clauses
      .slice(0, 6)
      .map((clause, idx) => ({
        title: clause.charAt(0).toUpperCase() + clause.slice(1).slice(0, 120),
        description: `Action item extracted from "${clean.slice(0, 80)}"`,
        priority: idx === 0 ? "high" : "medium",
      }));

    subtasks.push({
      title: `Verify final completion & sign-off for ${clean.slice(0, 60)}`,
      description: "Confirm all deliverables are ready before the deadline.",
      priority: "medium",
    });
    return { subtasks };
  }

  return {
    subtasks: [
      {
        title: `Scope requirements & timeline: ${clean.slice(0, 80)}`,
        description: "List owners, dependencies, and target completion date.",
        priority: "high",
      },
      {
        title: `Secure approvals & resources for ${clean.slice(0, 80)}`,
        description: "Confirm venue, budget, or faculty clearances needed.",
        priority: "high",
      },
      {
        title: `Execute core deliverables: ${clean.slice(0, 80)}`,
        description: "Complete primary preparation work and attach proof/files.",
        priority: "medium",
      },
      {
        title: `Final review & dry-run check: ${clean.slice(0, 80)}`,
        description: "Verify readiness and clear any remaining blockers.",
        priority: "medium",
      },
    ],
  };
}

export function buildRuleBasedBlockerAdvice(
  clubName: string,
  openBlockers: readonly {
    title: string;
    description: string;
    urgency: string;
    status: string;
  }[]
): AiBlockerAssistantSuggestion {
  const urgentCount = openBlockers.filter(
    (b) => b.urgency === "critical" || b.urgency === "high"
  ).length;

  const overview = `${clubName} currently has ${openBlockers.length} unresolved blocker${
    openBlockers.length === 1 ? "" : "s"
  } (${urgentCount} high/critical). Prioritize unblocking high-urgency approvals first to protect upcoming deadlines.`;

  const recommendations = openBlockers.slice(0, 8).map((b) => {
    const steps: string[] = [];
    const lower = `${b.title} ${b.description}`.toLowerCase();
    if (lower.includes("approval") || lower.includes("dean") || lower.includes("sign")) {
      steps.push("Send a direct follow-up with the signed form/roster to Student Affairs or Faculty Advisor.");
    } else if (lower.includes("vendor") || lower.includes("quote") || lower.includes("budget")) {
      steps.push("Request an itemized backup quote and confirm treasurer approval.");
    } else {
      steps.push("Schedule a 10-minute escalation check with the linked task owner.");
    }
    steps.push("Assign a dedicated Admin or Team Leader owner on the Blocker Radar page.");
    steps.push("Move blocker status to 'In Progress' and document resolution notes once cleared.");

    return {
      blockerTitle: b.title,
      suggestedNextSteps: steps.slice(0, 4),
    };
  });

  return { overview, recommendations };
}

export function buildRuleBasedEventSummary(input: {
  event: { title: string; starts_at: string; venue: string | null; status: string };
  health: EventHealthMetrics;
  tasks: readonly { title: string; status: string; priority: string }[];
  blockers: readonly { title: string; urgency: string; status: string }[];
}): AiNarrativeSummarySuggestion {
  const { event, health, tasks, blockers } = input;
  const healthLabel =
    health.healthStatus === "on_track"
      ? "On Track"
      : health.healthStatus === "needs_attention"
        ? "Needs Attention"
        : "At Risk";

  const openTasks = tasks.filter((t) => t.status !== "completed");
  const openBlockers = blockers.filter((b) => b.status !== "resolved");

  const summaryMarkdown = [
    `**Status:** ${event.status.toUpperCase()} · **Health:** ${healthLabel} (${health.completionPercentage}% complete)`,
    `**Venue:** ${event.venue || "TBD"} · **Scheduled:** ${new Date(event.starts_at).toLocaleString()}`,
    "",
    `- **Completed Tasks:** ${health.completedTasks} / ${health.totalTasks}`,
    `- **Pending Tasks:** ${health.pendingTasks} (${health.overdueTasks} overdue)`,
    `- **Unresolved Blockers:** ${health.unresolvedBlockers}`,
    "",
    openTasks.length > 0
      ? `**Pending Focus:** ${openTasks.slice(0, 5).map((t) => `${t.title} (${t.priority})`).join("; ")}`
      : "**Pending Focus:** All assigned tasks are complete.",
  ].join("\n");

  const recommendedActions: string[] = [];
  if (openBlockers.length > 0) {
    recommendedActions.push(
      `Resolve ${openBlockers.length} open blocker(s): ${openBlockers.map((b) => b.title).slice(0, 2).join(", ")}`
    );
  }
  if (health.overdueTasks > 0) {
    recommendedActions.push(`Follow up on ${health.overdueTasks} overdue task(s) immediately.`);
  }
  if (recommendedActions.length === 0) {
    recommendedActions.push("Keep monitoring upcoming preparation checklist items.");
  }

  return {
    headline: `${event.title} — ${healthLabel}`,
    summaryMarkdown,
    recommendedActions,
  };
}

export function buildRuleBasedWeeklySummary(input: {
  clubName: string;
  recentLogs: readonly { summary: string }[];
  upcomingEvents: readonly { title: string; starts_at: string; status: string }[];
  openBlockers: readonly { title: string; urgency: string }[];
}): AiNarrativeSummarySuggestion {
  const summaryMarkdown = [
    `**${input.clubName} Weekly Snapshot**`,
    "",
    `- **Recent 7-Day Activity Items:** ${input.recentLogs.length}`,
    `- **Upcoming Events:** ${input.upcomingEvents.length}`,
    `- **Open Blockers:** ${input.openBlockers.length}`,
    "",
    input.upcomingEvents.length > 0
      ? `**Next Events:** ${input.upcomingEvents.slice(0, 4).map((e) => `${e.title} (${new Date(e.starts_at).toLocaleDateString()})`).join(", ")}`
      : "**Next Events:** None scheduled.",
    input.recentLogs.length > 0
      ? `**Latest Milestones:** ${input.recentLogs.slice(0, 4).map((l) => l.summary).join(" · ")}`
      : "**Latest Milestones:** No activity logged in the last 7 days.",
  ].join("\n");

  const recommendedActions: string[] = [];
  if (input.openBlockers.length > 0) {
    recommendedActions.push(
      `Clear ${input.openBlockers.length} unresolved blocker(s) in Blocker Radar.`
    );
  }
  if (input.upcomingEvents.length > 0) {
    recommendedActions.push(
      `Review checklist readiness for "${input.upcomingEvents[0]!.title}".`
    );
  } else {
    recommendedActions.push("Schedule the next club event or workshop.");
  }

  return {
    headline: `${input.clubName} — Weekly Operations Digest`,
    summaryMarkdown,
    recommendedActions,
  };
}
