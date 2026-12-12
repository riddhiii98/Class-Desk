import { redirect } from "next/navigation";
import { AddMemberForm } from "@/components/workspace/add-member-form";
import { MembersTable, type MemberDirectoryRow } from "@/components/workspace/members-table";
import { SettingsTabs } from "@/components/workspace/settings-tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/constants/roles";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function MembersPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const members = await fetchClubMembersWithProfiles(
    supabase,
    auth.activeClub.id
  );

  const rows: MemberDirectoryRow[] = members.map((m) => ({
    id: m.id,
    userId: m.userId,
    fullName: m.fullName,
    email: m.email,
    department: m.department,
    role: m.role,
    title: m.title,
  }));

  const canManageRoles = hasPermission(
    auth.activeMembership.role,
    "members:manage"
  );
  const canAddMembers = hasPermission(
    auth.activeMembership.role,
    "events:manage"
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Member Directory &amp; Roles
        </h1>
        <p className="text-sm text-muted-foreground">
          {rows.length} active member{rows.length === 1 ? "" : "s"} in{" "}
          {auth.activeClub.name}.
        </p>
      </div>

      <SettingsTabs />

      {canAddMembers ? (
        <Card>
          <CardHeader>
            <CardTitle>Add Member to Club</CardTitle>
            <CardDescription>
              Add any registered Club Desk user to {auth.activeClub.name} by
              email.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AddMemberForm currentUserRole={auth.activeMembership.role} />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Active Club Members</CardTitle>
          <CardDescription>
            {canManageRoles
              ? "As Admin, you can update member roles cleanly with database RLS enforcement."
              : "Role changes are restricted to Club Admins."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MembersTable members={rows} canManageRoles={canManageRoles} />
        </CardContent>
      </Card>
    </div>
  );
}
