import type { SupabaseClient } from "@supabase/supabase-js";
import type { ClubRole } from "@/lib/constants/roles";
import type { Database } from "@/lib/supabase/types";

export interface ClubMemberOption {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  department: string | null;
  role: ClubRole;
  title: string | null;
}

export async function fetchClubMembersWithProfiles(
  supabase: SupabaseClient<Database>,
  clubId: string
): Promise<ClubMemberOption[]> {
  const { data: rawMembers } = await supabase
    .from("club_members")
    .select("id, user_id, role, title")
    .eq("club_id", clubId)
    .eq("status", "active")
    .order("joined_at", { ascending: true });

  const memberList = rawMembers ?? [];
  if (memberList.length === 0) return [];

  const userIds = memberList.map((m) => m.user_id);
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, email, department")
    .in("id", userIds);

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  return memberList.map((m) => {
    const p = profileMap.get(m.user_id);
    return {
      id: m.id,
      userId: m.user_id,
      fullName: p?.full_name || p?.email || "Club Member",
      email: p?.email || "",
      department: p?.department ?? null,
      role: m.role,
      title: m.title,
    };
  });
}
