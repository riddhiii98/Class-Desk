import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

/**
 * Verify that an optional record ID belongs to the verified active club.
 */
export async function verifyClubRecord(
  supabase: SupabaseClient<Database>,
  table: "events" | "teams" | "tasks" | "club_members",
  recordId: string | null | undefined,
  clubId: string
): Promise<boolean> {
  if (!recordId) return true;
  const { count } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("id", recordId)
    .eq("club_id", clubId);
  return (count ?? 0) > 0;
}

/**
 * Filter a list of IDs down to only those belonging to the verified active club.
 */
export async function filterClubTeamIds(
  supabase: SupabaseClient<Database>,
  teamIds: readonly string[],
  clubId: string
): Promise<string[]> {
  if (teamIds.length === 0) return [];
  const { data } = await supabase
    .from("teams")
    .select("id")
    .eq("club_id", clubId)
    .in("id", [...teamIds]);
  return (data ?? []).map((row) => row.id);
}
