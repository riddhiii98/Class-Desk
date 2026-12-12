import fs from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { CalendarDays } from "lucide-react";
import { describe, expect, it } from "vitest";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  createClubSchema,
  loginSchema,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
  updateMemberRoleSchema,
} from "@/lib/validation/auth";

describe("Phase 2 & 3 validation schemas", () => {
  it("validates login and registration inputs", () => {
    expect(
      loginSchema.safeParse({ email: "lead@college.edu", password: "secret123" })
        .success
    ).toBe(true);
    expect(
      loginSchema.safeParse({ email: "not-an-email", password: "123" }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        fullName: "Aarav Sharma",
        email: "aarav@college.edu",
        password: "strongpassword",
        clubName: "Nova Makers Club",
      }).success
    ).toBe(true);
  });

  it("enforces matching passwords on reset and valid graduation year on profile", () => {
    expect(
      resetPasswordSchema.safeParse({
        password: "newpassword1",
        confirmPassword: "newpassword2",
      }).success
    ).toBe(false);

    expect(
      profileSchema.safeParse({
        fullName: "Priya Nair",
        graduationYear: "2027",
      }).success
    ).toBe(true);

    expect(
      profileSchema.safeParse({
        fullName: "Priya Nair",
        graduationYear: "1990",
      }).success
    ).toBe(false);
  });

  it("validates club creation and member role updates", () => {
    expect(createClubSchema.safeParse({ name: "A" }).success).toBe(false);
    expect(createClubSchema.safeParse({ name: "Robotics Guild" }).success).toBe(
      true
    );
    expect(
      updateMemberRoleSchema.safeParse({
        memberId: "00000000-0000-4000-8000-000000000001",
        role: "secretary",
      }).success
    ).toBe(true);
  });
});

describe("Phase 2 UI primitives", () => {
  it("renders StatusBadge, Avatar initials, and EmptyState", () => {
    render(
      <div>
        <StatusBadge value="secretary" />
        <StatusBadge value="at_risk" />
        <Avatar name="Aarav Sharma" />
        <EmptyState
          icon={CalendarDays}
          title="No events yet"
          description="Schedule your first club event."
        />
      </div>
    );

    expect(screen.getByText("Secretary")).toBeInTheDocument();
    expect(screen.getByText("At Risk")).toBeInTheDocument();
    expect(screen.getByText("AS")).toBeInTheDocument();
    expect(screen.getByText("No events yet")).toBeInTheDocument();
  });
});

describe("Phase 3 SQL schema & RLS completeness", () => {
  const root = process.cwd();
  const schemaSql = fs.readFileSync(
    path.join(root, "supabase/migrations/0001_initial_schema.sql"),
    "utf8"
  );
  const rlsSql = fs.readFileSync(
    path.join(root, "supabase/migrations/0002_rls_policies.sql"),
    "utf8"
  );

  const requiredTables = [
    "profiles",
    "clubs",
    "club_members",
    "teams",
    "team_members",
    "events",
    "tasks",
    "task_comments",
    "task_attachments",
    "blockers",
    "announcements",
    "notifications",
    "activity_logs",
    "event_reports",
    "event_templates",
  ];

  it("creates and enables RLS on all 15 required core tables", () => {
    for (const table of requiredTables) {
      expect(schemaSql).toContain(`create table public.${table}`);
      expect(rlsSql).toContain(
        `alter table public.${table} enable row level security;`
      );
    }
    expect(rlsSql).toContain("create or replace function public.create_club_workspace");
  });
});
