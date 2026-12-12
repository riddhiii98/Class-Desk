import { redirect } from "next/navigation";
import { ClubSettingsForm } from "@/components/workspace/club-settings-form";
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

export const dynamic = "force-dynamic";

export default async function ClubSettingsPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const canManage = hasPermission(auth.activeMembership.role, "club:manage");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Club Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure workspace metadata for {auth.activeClub.name}.
        </p>
      </div>

      <SettingsTabs />

      <Card>
        <CardHeader>
          <CardTitle>{auth.activeClub.name}</CardTitle>
          <CardDescription>
            Slug: <code>{auth.activeClub.slug}</code>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ClubSettingsForm
            canManage={canManage}
            initial={{
              name: auth.activeClub.name,
              tagline: auth.activeClub.tagline,
              description: auth.activeClub.description ?? "",
              institutionName: auth.activeClub.institution_name ?? "",
              collegeName: auth.activeClub.college_name ?? "",
              termLabel: auth.activeClub.term_label,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
