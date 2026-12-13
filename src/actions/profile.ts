"use server";

import { revalidatePath } from "next/cache";
import { requireAuthContext } from "@/lib/auth/guards";
import { canModifyFeatures } from "@/lib/constants/roles";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validation/auth";
import type { ActionResult } from "@/actions/auth";

export async function updateProfileAction(input: {
  fullName: string;
  department?: string;
  graduationYear?: string;
  phone?: string;
  bio?: string;
}): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid profile data.",
    };
  }

  try {
    const ctx = await requireAuthContext();
    const canEdit = ctx.memberships.some((m) => canModifyFeatures(m.role));
    if (!canEdit) {
      return {
        ok: false,
        message: "Only Club Admins or Team Leaders can modify profile settings.",
      };
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return { ok: false, message: "Supabase is not configured." };
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: parsed.data.fullName,
        department: parsed.data.department || null,
        graduation_year: parsed.data.graduationYear
          ? Number(parsed.data.graduationYear)
          : null,
        phone: parsed.data.phone || null,
        bio: parsed.data.bio || null,
      })
      .eq("id", ctx.user.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    revalidatePath("/settings/profile");
    revalidatePath("/", "layout");
    return { ok: true, message: "Profile saved." };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Failed to save profile.",
    };
  }
}
