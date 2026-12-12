import { redirect } from "next/navigation";
import { AiWorkspace } from "@/components/ai/ai-workspace";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/constants/roles";
import { getEnvironmentStatus } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AiAssistantPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const env = getEnvironmentStatus();
  const { data: events } = await supabase
    .from("events")
    .select("id, title")
    .eq("club_id", auth.activeClub.id)
    .order("starts_at", { ascending: true });

  const role = auth.activeMembership.role;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          CLUB DESK AI Assistant
        </h1>
        <p className="text-sm text-muted-foreground">
          Server-side, approval-gated planning, task breakdown, blocker triage,
          and summaries for {auth.activeClub.name}.
        </p>
      </div>

      <AiWorkspace
        aiConfigured={env.aiConfigured}
        aiProvider={env.aiProvider}
        canUseAi={hasPermission(role, "ai:use")}
        canSaveEvents={hasPermission(role, "events:manage")}
        canSaveTasks={hasPermission(role, "tasks:assign")}
        canSaveReports={hasPermission(role, "reports:generate")}
        events={events ?? []}
      />
    </div>
  );
}
