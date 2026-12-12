import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { computeEventHealth } from "@/lib/services/event-health";
import {
  addMemberByEmailSchema,
  blockerCreateSchema,
  blockerUpdateSchema,
  eventSchema,
  taskCommentSchema,
  taskSchema,
  teamSchema,
} from "@/lib/validation/workspace";

describe("Event Health Calculation Rules", () => {
  const now = new Date("2026-12-12T12:00:00Z");

  it("returns on_track when tasks are clean and no blockers exist", () => {
    const res = computeEventHealth(
      [
        { status: "completed", due_date: "2026-12-10T10:00:00Z" },
        { status: "in_progress", due_date: "2026-12-15T10:00:00Z" },
      ],
      [],
      now
    );

    expect(res.totalTasks).toBe(2);
    expect(res.completedTasks).toBe(1);
    expect(res.overdueTasks).toBe(0);
    expect(res.completionPercentage).toBe(50);
    expect(res.healthStatus).toBe("on_track");
  });

  it("returns needs_attention for 1-2 overdue tasks or medium unresolved blockers", () => {
    const res = computeEventHealth(
      [{ status: "pending", due_date: "2026-12-11T10:00:00Z" }],
      [{ status: "open", urgency: "medium" }],
      now
    );

    expect(res.overdueTasks).toBe(1);
    expect(res.unresolvedBlockers).toBe(1);
    expect(res.healthStatus).toBe("needs_attention");
  });

  it("returns at_risk for high/critical blockers or >= 3 overdue tasks", () => {
    const criticalBlocker = computeEventHealth(
      [{ status: "completed", due_date: "2026-12-11T10:00:00Z" }],
      [{ status: "in_progress", urgency: "critical" }],
      now
    );
    expect(criticalBlocker.healthStatus).toBe("at_risk");

    const manyOverdue = computeEventHealth(
      [
        { status: "pending", due_date: "2026-12-09T10:00:00Z" },
        { status: "in_progress", due_date: "2026-12-10T10:00:00Z" },
        { status: "blocked", due_date: "2026-12-11T10:00:00Z" },
      ],
      [],
      now
    );
    expect(manyOverdue.overdueTasks).toBe(3);
    expect(manyOverdue.healthStatus).toBe("at_risk");
  });
});

describe("Phase 4 Workspace Zod Schemas", () => {
  it("validates event date ordering", () => {
    expect(
      eventSchema.safeParse({
        title: "Hackathon 2026",
        startsAt: "2026-12-20T09:00",
        endsAt: "2026-12-19T09:00",
      }).success
    ).toBe(false);

    expect(
      eventSchema.safeParse({
        title: "Hackathon 2026",
        startsAt: "2026-12-20T09:00",
        endsAt: "2026-12-21T09:00",
      }).success
    ).toBe(true);
  });

  it("validates tasks, comments, teams, member invites, and blockers", () => {
    expect(
      taskSchema.safeParse({ title: "Print event passes", priority: "high" })
        .success
    ).toBe(true);
    expect(
      taskCommentSchema.safeParse({
        taskId: "00000000-0000-4000-8000-000000000001",
        body: "Vendor confirmed pickup at 4 PM",
      }).success
    ).toBe(true);
    expect(
      teamSchema.safeParse({ name: "Logistics", color: "#2563EB" }).success
    ).toBe(true);
    expect(
      teamSchema.safeParse({ name: "Logistics", color: "blue" }).success
    ).toBe(false);
    expect(
      addMemberByEmailSchema.safeParse({
        email: "lead@college.edu",
        role: "team_lead",
      }).success
    ).toBe(true);
    expect(
      blockerCreateSchema.safeParse({
        title: "AV Quote Missing",
        description: "Waiting for vendor invoice before treasurer sign-off.",
        urgency: "critical",
      }).success
    ).toBe(true);
    expect(
      blockerUpdateSchema.safeParse({
        blockerId: "00000000-0000-4000-8000-000000000002",
        status: "resolved",
        resolutionNotes: "Approved by faculty advisor.",
      }).success
    ).toBe(true);
  });

  it("includes Phase 4 RPC role guard in SQL migration", () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0004_phase4_helpers.sql"),
      "utf8"
    );
    expect(sql).toContain("add_club_member_by_email");
    expect(sql).toContain("Secretaries can only assign Team Lead or Member roles");
  });
});
