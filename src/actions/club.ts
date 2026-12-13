"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireAuthContext, requireClubPermission } from "@/lib/auth/guards";
import { ACTIVE_CLUB_COOKIE } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  createClubSchema,
  updateClubSchema,
  updateMemberRoleSchema,
} from "@/lib/validation/auth";
import type { ActionResult } from "@/actions/auth";

export async function createClubWorkspaceAction(input: {
  name: string;
  tagline?: string;
  institutionName?: string;
  termLabel?: string;
}): Promise<ActionResult & { clubId?: string }> {
  const parsed = createClubSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid club details.",
    };
  }

  try {
    const ctx = await requireAuthContext();
    const isTeamLeader = ctx.memberships.some((m) => m.role === "team_lead");
    if (!isTeamLeader) {
      return {
        ok: false,
        message: "Only Team Leaders can add a new club.",
      };
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return { ok: false, message: "Supabase is not configured." };
    }

    const { data: clubId, error } = await supabase.rpc("create_club_workspace", {
      p_name: parsed.data.name,
      p_tagline:
        parsed.data.tagline || "One Platform. Every Club. Everything Organized.",
      p_institution_name: parsed.data.institutionName || null,
      p_term_label: parsed.data.termLabel || "Academic Year 2026-27",
    });

    if (error || !clubId) {
      return {
        ok: false,
        message: error?.message ?? "Could not create club workspace.",
      };
    }

    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_CLUB_COOKIE, clubId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
    });

    revalidatePath("/", "layout");
    return {
      ok: true,
      clubId,
      message: "Club workspace created successfully.",
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to create club.",
    };
  }
}

export async function switchActiveClubAction(
  clubId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireAuthContext();
    const isMember = ctx.memberships.some((m) => m.club_id === clubId);
    if (!isMember) {
      return { ok: false, message: "You are not an active member of that club." };
    }

    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_CLUB_COOKIE, clubId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
    });

    revalidatePath("/", "layout");
    return { ok: true, message: "Switched active club." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Could not switch club.",
    };
  }
}

export async function updateClubSettingsAction(input: {
  name: string;
  tagline?: string;
  description?: string;
  institutionName?: string;
  collegeName?: string;
  termLabel?: string;
}): Promise<ActionResult> {
  const parsed = updateClubSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid club settings.",
    };
  }

  try {
    const ctx = await requireClubPermission("club:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return { ok: false, message: "Supabase is not configured." };
    }

    const { error } = await supabase
      .from("clubs")
      .update({
        name: parsed.data.name,
        tagline:
          parsed.data.tagline || "One Platform. Every Club. Everything Organized.",
        description: parsed.data.description || null,
        institution_name: parsed.data.institutionName || null,
        college_name: parsed.data.collegeName || null,
        term_label: parsed.data.termLabel || "Academic Year 2026-27",
      })
      .eq("id", ctx.activeClub.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    revalidatePath("/settings/club");
    revalidatePath("/", "layout");
    return { ok: true, message: "Club settings updated." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function updateMemberRoleAction(input: {
  memberId: string;
  role: "admin" | "secretary" | "team_lead" | "member";
  title?: string;
}): Promise<ActionResult> {
  const parsed = updateMemberRoleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid member role input.",
    };
  }

  try {
    const ctx = await requireClubPermission("members:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return { ok: false, message: "Supabase is not configured." };
    }

    // Prevent removing the last remaining admin of a club
    if (
      parsed.data.memberId === ctx.activeMembership.id &&
      parsed.data.role !== "admin"
    ) {
      const { count } = await supabase
        .from("club_members")
        .select("id", { count: "exact", head: true })
        .eq("club_id", ctx.activeClub.id)
        .eq("role", "admin")
        .eq("status", "active");

      if ((count ?? 0) <= 1) {
        return {
          ok: false,
          message: "Promote another member to Admin before changing your own role.",
        };
      }
    }

    const { error } = await supabase
      .from("club_members")
      .update({
        role: parsed.data.role,
        title: parsed.data.title || null,
      })
      .eq("id", parsed.data.memberId)
      .eq("club_id", ctx.activeClub.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    revalidatePath("/members");
    revalidatePath("/settings/club");
    return { ok: true, message: "Member role updated." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
