import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/workspace/profile-form";
import { SettingsTabs } from "@/components/workspace/settings-tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/session";
import { canModifyFeatures } from "@/lib/constants/roles";

export const dynamic = "force-dynamic";

export default async function ProfileSettingsPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  const canEdit = auth.memberships.some((m) => canModifyFeatures(m.role));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Workspace Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your personal profile, club preferences, and member roles.
        </p>
      </div>

      <SettingsTabs />

      <Card>
        <CardHeader>
          <CardTitle>Your Profile</CardTitle>
          <CardDescription>
            Visible to fellow members inside your active club workspaces.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            canEdit={canEdit}
            initial={{
              fullName: auth.profile?.full_name ?? "",
              email: auth.user.email ?? "",
              department: auth.profile?.department ?? "",
              graduationYear: auth.profile?.graduation_year
                ? String(auth.profile.graduation_year)
                : "",
              phone: auth.profile?.phone ?? "",
              bio: auth.profile?.bio ?? "",
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
