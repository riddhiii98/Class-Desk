import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export const ACTIVE_CLUB_COOKIE = "club_desk_active_club";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type ClubRow = Database["public"]["Tables"]["clubs"]["Row"];
type ClubMemberRow = Database["public"]["Tables"]["club_members"]["Row"];

export interface ClubMembershipWithClub extends ClubMemberRow {
  club: ClubRow;
}

export interface AuthContext {
  configured: boolean;
  user: User | null;
  profile: ProfileRow | null;
  memberships: ClubMembershipWithClub[];
  activeMembership: ClubMembershipWithClub | null;
  activeClub: ClubRow | null;
}

/** Resolve authenticated user, profile, verified club memberships, and active club. */
export async function getAuthContext(): Promise<AuthContext> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      user: null,
      profile: null,
      memberships: [],
      activeMembership: null,
      activeClub: null,
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      configured: true,
      user: null,
      profile: null,
      memberships: [],
      activeMembership: null,
      activeClub: null,
    };
  }

  const [{ data: profile }, { data: rawMemberships }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("club_members")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("joined_at", { ascending: true }),
  ]);

  const memberRows = rawMemberships ?? [];
  let memberships: ClubMembershipWithClub[] = [];

  if (memberRows.length > 0) {
    const clubIds = memberRows.map((m) => m.club_id);
    const { data: clubs } = await supabase
      .from("clubs")
      .select("*")
      .in("id", clubIds);

    const clubMap = new Map((clubs ?? []).map((c) => [c.id, c]));
    memberships = memberRows
      .map((member) => {
        const club = clubMap.get(member.club_id);
        return club ? { ...member, club } : null;
      })
      .filter((item): item is ClubMembershipWithClub => item !== null);
  }

  const cookieStore = await cookies();
  const preferredClubId = cookieStore.get(ACTIVE_CLUB_COOKIE)?.value;
  const activeMembership =
    memberships.find((m) => m.club_id === preferredClubId) ??
    memberships[0] ??
    null;

  return {
    configured: true,
    user,
    profile: profile ?? null,
    memberships,
    activeMembership,
    activeClub: activeMembership?.club ?? null,
  };
}
