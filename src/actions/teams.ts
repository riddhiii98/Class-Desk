"use server";

import { revalidatePath } from "next/cache";
import { verifyClubRecord } from "@/lib/auth/club-scope";
import { requireClubPermission } from "@/lib/auth/guards";
import { logClubActivity } from "@/lib/services/activity";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  addMemberByEmailSchema,
  teamSchema,
} from "@/lib/validation/workspace";
import type { ActionResult } from "@/actions/auth";
import type { z } from "zod";

export async function createTeamAction(
  input: z.input<typeof teamSchema>
): Promise<ActionResult & { teamId?: string }> {
  const parsed = teamSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid team details.",
    };
  }

  try {
    const ctx = await requireClubPermission("teams:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { data: created, error } = await supabase
      .from("teams")
      .insert({
        club_id: ctx.activeClub.id,
        name: parsed.data.name,
        description: parsed.data.description || null,
        lead_member_id: parsed.data.leadMemberId || null,
        color: parsed.data.color,
      })
      .select("id")
      .single();

    if (error || !created) {
      return { ok: false, message: error?.message ?? "Failed to create team." };
    }

    if (parsed.data.leadMemberId) {
      await supabase.from("team_members").upsert(
        {
          club_id: ctx.activeClub.id,
          team_id: created.id,
          member_id: parsed.data.leadMemberId,
        },
        { onConflict: "team_id,member_id" }
      );
    }

    await logClubActivity({
      supabase,
      clubId: ctx.activeClub.id,
      actorId: ctx.activeMembership.id,
      action: "team.created",
      entityType: "team",
      entityId: created.id,
      summary: `Created team "${parsed.data.name}"`,
    });

    revalidatePath("/teams");
    return { ok: true, teamId: created.id, message: "Team created." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function addMemberToTeamAction(
  teamId: string,
  memberId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireClubPermission("teams:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const [validTeam, validMember] = await Promise.all([
      verifyClubRecord(supabase, "teams", teamId, ctx.activeClub.id),
      verifyClubRecord(supabase, "club_members", memberId, ctx.activeClub.id),
    ]);
    if (!validTeam || !validMember) {
      return {
        ok: false,
        message: "Team or member does not belong to the active club.",
      };
    }

    const { error } = await supabase.from("team_members").upsert(
      {
        club_id: ctx.activeClub.id,
        team_id: teamId,
        member_id: memberId,
      },
      { onConflict: "team_id,member_id" }
    );

    if (error) return { ok: false, message: error.message };

    revalidatePath(`/teams/${teamId}`);
    revalidatePath("/teams");
    return { ok: true, message: "Member added to team." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function removeMemberFromTeamAction(
  teamId: string,
  memberId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireClubPermission("teams:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    const { error } = await supabase
      .from("team_members")
      .delete()
      .eq("club_id", ctx.activeClub.id)
      .eq("team_id", teamId)
      .eq("member_id", memberId);

    if (error) return { ok: false, message: error.message };

    revalidatePath(`/teams/${teamId}`);
    revalidatePath("/teams");
    return { ok: true, message: "Member removed from team." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}

export async function addClubMemberByEmailAction(
  input: z.input<typeof addMemberByEmailSchema>
): Promise<ActionResult> {
  const parsed = addMemberByEmailSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid member details.",
    };
  }

  try {
    const ctx = await requireClubPermission("events:manage");
    const supabase = await createServerSupabaseClient();
    if (!supabase) return { ok: false, message: "Supabase is not configured." };

    if (
      ctx.activeMembership.role !== "admin" &&
      (parsed.data.role === "admin" || parsed.data.role === "secretary")
    ) {
      return {
        ok: false,
        message: "Only Club Admins can assign Admin or Secretary roles.",
      };
    }

    const { error } = await supabase.rpc("add_club_member_by_email", {
      p_club_id: ctx.activeClub.id,
      p_email: parsed.data.email,
      p_role: parsed.data.role,
      p_title: parsed.data.title || null,
    });

    if (error) return { ok: false, message: error.message };

    revalidatePath("/members");
    revalidatePath("/teams");
    return { ok: true, message: "Member added to club workspace." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Permission denied.",
    };
  }
}
