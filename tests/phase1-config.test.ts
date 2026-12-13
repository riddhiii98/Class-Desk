import { describe, expect, it } from "vitest";
import { SIDEBAR_NAV_ITEMS } from "@/lib/constants/navigation";
import {
  canCreateClub,
  canModifyFeatures,
  CLUB_ROLES,
  hasMinimumRole,
  hasPermission,
} from "@/lib/constants/roles";
import { getEnvironmentStatus } from "@/lib/env";

describe("Phase 1 core configuration & RBAC rules", () => {
  it("defines the four canonical club roles with Admin & Team Lead above Secretary & Member", () => {
    expect(CLUB_ROLES).toEqual(["admin", "secretary", "team_lead", "member"]);
    expect(hasMinimumRole("admin", "team_lead")).toBe(true);
    expect(hasMinimumRole("team_lead", "secretary")).toBe(true);
    expect(hasMinimumRole("secretary", "member")).toBe(true);
    expect(hasMinimumRole("member", "team_lead")).toBe(false);
  });

  it("allows only Admin and Team Lead to mutate features, and only Team Lead to add clubs", () => {
    expect(canModifyFeatures("admin")).toBe(true);
    expect(canModifyFeatures("team_lead")).toBe(true);
    expect(canModifyFeatures("secretary")).toBe(false);
    expect(canModifyFeatures("member")).toBe(false);

    expect(canCreateClub("team_lead")).toBe(true);
    expect(canCreateClub("admin")).toBe(false);
    expect(canCreateClub("secretary")).toBe(false);
    expect(canCreateClub("member")).toBe(false);

    expect(hasPermission("admin", "club:manage")).toBe(true);
    expect(hasPermission("team_lead", "events:manage")).toBe(true);
    expect(hasPermission("team_lead", "clubs:create")).toBe(true);
    expect(hasPermission("admin", "clubs:create")).toBe(false);
    expect(hasPermission("secretary", "events:manage")).toBe(false);
    expect(hasPermission("member", "tasks:assign")).toBe(false);
    expect(hasPermission("member", "blockers:report")).toBe(false);
  });

  it("configures all 10 required sidebar navigation items", () => {
    expect(SIDEBAR_NAV_ITEMS).toHaveLength(10);
    expect(SIDEBAR_NAV_ITEMS.map((item) => item.label)).toEqual([
      "Dashboard",
      "Events",
      "Tasks",
      "Calendar",
      "Teams",
      "Blockers",
      "Announcements",
      "Reports",
      "AI Assistant",
      "Settings",
    ]);
  });

  it("reports environment status safely without crashing when keys are unset", () => {
    const status = getEnvironmentStatus();
    expect(status.appUrl).toBe("http://localhost:3000");
    expect(typeof status.supabaseConfigured).toBe("boolean");
    expect(typeof status.aiConfigured).toBe("boolean");
  });
});
