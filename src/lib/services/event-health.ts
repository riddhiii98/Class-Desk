export type EventHealthStatus = "on_track" | "needs_attention" | "at_risk";

export interface EventHealthMetrics {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  unresolvedBlockers: number;
  criticalOrHighBlockers: number;
  completionPercentage: number;
  healthStatus: EventHealthStatus;
  reasons: string[];
  nextDeadlines: {
    id: string;
    title: string;
    dueDate: string;
    overdue: boolean;
  }[];
}

interface HealthTaskInput {
  id?: string;
  title?: string;
  status: string;
  due_date: string | null;
}

interface HealthBlockerInput {
  status: string;
  urgency: string;
}

/**
 * Compute transparent rule-based event health from actual database tasks and blockers.
 */
export function computeEventHealth(
  tasks: readonly HealthTaskInput[],
  blockers: readonly HealthBlockerInput[],
  now: Date = new Date()
): EventHealthMetrics {
  const nowMs = now.getTime();
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "completed").length;
  const pendingTasks = totalTasks - completedTasks;
  const overdueTasks = tasks.filter(
    (t) =>
      t.status !== "completed" &&
      Boolean(t.due_date) &&
      new Date(t.due_date as string).getTime() < nowMs
  ).length;

  const openBlockers = blockers.filter((b) => b.status !== "resolved");
  const unresolvedBlockers = openBlockers.length;
  const criticalOrHighBlockers = openBlockers.filter(
    (b) => b.urgency === "critical" || b.urgency === "high"
  ).length;

  const completionPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const reasons: string[] = [];
  let healthStatus: EventHealthStatus = "on_track";

  if (criticalOrHighBlockers > 0 || overdueTasks >= 3) {
    healthStatus = "at_risk";
    if (criticalOrHighBlockers > 0) {
      reasons.push(
        `${criticalOrHighBlockers} high/critical unresolved blocker${criticalOrHighBlockers === 1 ? "" : "s"}`
      );
    }
    if (overdueTasks >= 3) {
      reasons.push(`${overdueTasks} overdue tasks`);
    }
  } else if (unresolvedBlockers > 0 || overdueTasks > 0) {
    healthStatus = "needs_attention";
    if (unresolvedBlockers > 0) {
      reasons.push(
        `${unresolvedBlockers} unresolved blocker${unresolvedBlockers === 1 ? "" : "s"}`
      );
    }
    if (overdueTasks > 0) {
      reasons.push(
        `${overdueTasks} overdue task${overdueTasks === 1 ? "" : "s"}`
      );
    }
  } else {
    reasons.push("No overdue tasks or unresolved blockers");
  }

  const nextDeadlines = tasks
    .filter((t) => t.status !== "completed" && Boolean(t.due_date))
    .sort(
      (a, b) =>
        new Date(a.due_date as string).getTime() -
        new Date(b.due_date as string).getTime()
    )
    .slice(0, 4)
    .map((t, index) => ({
      id: t.id ?? `task-${index}`,
      title: t.title ?? "Task",
      dueDate: t.due_date as string,
      overdue: new Date(t.due_date as string).getTime() < nowMs,
    }));

  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    unresolvedBlockers,
    criticalOrHighBlockers,
    completionPercentage,
    healthStatus,
    reasons,
    nextDeadlines,
  };
}
