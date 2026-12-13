import Link from "next/link";
import { redirect } from "next/navigation";
import { Layers, ShieldAlert } from "lucide-react";
import { OnboardingClubForm } from "@/components/workspace/onboarding-form";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");

  const isTeamLeader = auth.memberships.some((m) => m.role === "team_lead");

  if (!isTeamLeader) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <Card>
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-warning/10 text-warning">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <CardTitle className="text-xl">
              Team Leader Access Required
            </CardTitle>
            <CardDescription>
              Only Team Leaders can add a new club workspace to Club Desk. Ask a
              Team Leader or Admin to invite you to an existing club.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {auth.activeClub ? (
              <Link href="/dashboard" className={buttonVariants({ size: "sm" })}>
                Back to Dashboard
              </Link>
            ) : (
              <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
                Back to Home
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl py-8">
      <Card>
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Layers className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">Create a Club Workspace</CardTitle>
          <CardDescription>
            Launch a dedicated workspace for your club&apos;s events, teams,
            tasks, and blockers as Team Leader.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OnboardingClubForm />
        </CardContent>
      </Card>
    </div>
  );
}
