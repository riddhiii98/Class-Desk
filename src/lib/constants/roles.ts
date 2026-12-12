export const CLUB_ROLES = ["admin", "secretary", "team_lead", "member"] as const;

export type ClubRole = (typeof CLUB_ROLES)[number];

export type Permission =
  | "club:manage"
  | "members:manage"
  | "events:manage"
  | "tasks:assign"
  | "tasks:update_own"
  | "teams:manage"
  | "blockers:report"
  | "blockers:resolve"
  | "announcements:publish"
  | "reports:generate"
  | "ai:use";

export const ROLE_LABELS: Record<ClubRole, string> = {
  admin: "Admin",
  secretary: "Secretary",
  team_lead: "Team Lead",
  member: "Member",
};

export const ROLE_HIERARCHY: Record<ClubRole, number> = {
  admin: 4,
  secretary: 3,
  team_lead: 2,
  member: 1,
};

export const ROLE_PERMISSIONS: Record<ClubRole, readonly Permission[]> = {
  admin: [
    "club:manage",
    "members:manage",
    "events:manage",
    "tasks:assign",
    "tasks:update_own",
    "teams:manage",
    "blockers:report",
    "blockers:resolve",
    "announcements:publish",
    "reports:generate",
    "ai:use",
  ],
  secretary: [
    "events:manage",
    "tasks:assign",
    "tasks:update_own",
    "teams:manage",
    "blockers:report",
    "blockers:resolve",
    "announcements:publish",
    "reports:generate",
    "ai:use",
  ],
  team_lead: [
    "tasks:assign",
    "tasks:update_own",
    "teams:manage",
    "blockers:report",
    "blockers:resolve",
    "ai:use",
  ],
  member: [
    "tasks:update_own",
    "blockers:report",
  ],
};

/** Check whether a club role grants a specific capability. */
export function hasPermission(role: ClubRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** Check whether a role meets or exceeds a minimum required role rank. */
export function hasMinimumRole(role: ClubRole, required: ClubRole): boolean {
  return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[required];
}
