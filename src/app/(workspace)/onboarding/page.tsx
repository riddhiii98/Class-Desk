import { Layers } from "lucide-react";
import { OnboardingClubForm } from "@/components/workspace/onboarding-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function OnboardingPage() {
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
            tasks, and blockers. You will be assigned as the Club Admin.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OnboardingClubForm />
        </CardContent>
      </Card>
    </div>
  );
}
