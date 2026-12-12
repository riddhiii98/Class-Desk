import { hasPermission, type ClubRole, type Permission } from "@/lib/constants/roles";
import { getAuthContext, type AuthContext, type ClubMembershipWithClub } from "@/lib/auth/session";
import type { Database } from "@/lib/supabase/types";

type ClubRow = Database["public"]["Tables"]["clubs"]["Row"];

export class AuthorizationError extends Error {
  constructor(
    message: string,
    public readonly code: "UNCONFIGURED" | "UNAUTHENTICATED" | "NO_CLUB" | "FORBIDDEN"
  ) {
    super(message);
    this.name = "AuthorizationError";
  }
}

export interface VerifiedClubContext extends AuthContext {
  user: NonNullable<AuthContext["user"]>;
  activeMembership: ClubMembershipWithClub;
  activeClub: ClubRow;
}

/** Require a verified authenticated Supabase session on the server. */
export async function requireAuthContext(): Promise<
  AuthContext & { user: NonNullable<AuthContext["user"]> }
> {
  const ctx = await getAuthContext();
  if (!ctx.configured) {
    throw new AuthorizationError(
      "Supabase is not configured yet.",
      "UNCONFIGURED"
    );
  }
  if (!ctx.user) {
    throw new AuthorizationError(
      "You must be signed in to perform this action.",
      "UNAUTHENTICATED"
    );
  }
  return { ...ctx, user: ctx.user };
}

/** Require an active verified club membership for the current user. */
export async function requireClubContext(): Promise<VerifiedClubContext> {
  const ctx = await requireAuthContext();
  if (!ctx.activeMembership || !ctx.activeClub) {
    throw new AuthorizationError(
      "Create or join a club workspace first.",
      "NO_CLUB"
    );
  }
  return {
    ...ctx,
    activeMembership: ctx.activeMembership,
    activeClub: ctx.activeClub,
  };
}

/** Enforce a permission on the server using the user's verified club role. */
export async function requireClubPermission(
  permission: Permission
): Promise<VerifiedClubContext> {
  const ctx = await requireClubContext();
  const role: ClubRole = ctx.activeMembership.role;
  if (!hasPermission(role, permission)) {
    throw new AuthorizationError(
      "You do not have permission to perform this action.",
      "FORBIDDEN"
    );
  }
  return ctx;
}
