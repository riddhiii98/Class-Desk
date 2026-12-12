import { describe, expect, it } from "vitest";
import { SIDEBAR_NAV_ITEMS } from "@/lib/constants/navigation";
import {
  CLUB_ROLES,
  hasMinimumRole,
  hasPermission,
} from "@/lib/constants/roles";
import { getEnvironmentStatus } from "@/lib/env";

describe("Phase 1 core configuration", () => {
  it("defines the four canonical club roles with strict hierarchy", () => {
    expect(CLUB_ROLES).toEqual(["admin", "secretary", "team_lead", "member"]);
    expect(hasMinimumRole("admin", "secretary")).toBe(true);
    expect(hasMinimumRole("secretary", "team_lead")).toBe(true);
    expect(hasMinimumRole("team_lead", "member")).toBe(true);
    expect(hasMinimumRole("member", "team_lead")).toBe(false);
  });

  it("enforces least-privilege permissions per role", () => {
    expect(hasPermission("admin", "club:manage")).toBe(true);
    expect(hasPermission("secretary", "events:manage")).toBe(true);
    expect(hasPermission("secretary", "club:manage")).toBe(false);
    expect(hasPermission("team_lead", "tasks:assign")).toBe(true);
    expect(hasPermission("member", "tasks:assign")).toBe(false);
    expect(hasPermission("member", "blockers:report")).toBe(true);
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
