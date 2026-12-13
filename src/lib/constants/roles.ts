export const CLUB_ROLES = ["admin", "secretary", "team_lead", "member"] as const;

export type ClubRole = (typeof CLUB_ROLES)[number];

export type Permission =
  | "clubs:create"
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
  team_lead: 3,
  secretary: 2,
  member: 1,
};

const FULL_FEATURE_PERMISSIONS: readonly Permission[] = [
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
];

export const ROLE_PERMISSIONS: Record<ClubRole, readonly Permission[]> = {
  admin: FULL_FEATURE_PERMISSIONS,
  team_lead: ["clubs:create", ...FULL_FEATURE_PERMISSIONS],
  secretary: [],
  member: [],
};

/** Check whether a club role grants a specific capability. */
export function hasPermission(role: ClubRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** Check whether a role can create/edit/delete workspace features (Admin or Team Lead only). */
export function canModifyFeatures(role: ClubRole): boolean {
  return role === "admin" || role === "team_lead";
}

/** Check whether a role can create a new club workspace (Team Lead only). */
export function canCreateClub(role: ClubRole): boolean {
  return role === "team_lead";
}

/** Check whether a role meets or exceeds a minimum required role rank. */
export function hasMinimumRole(role: ClubRole, required: ClubRole): boolean {
  return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[required];
}
