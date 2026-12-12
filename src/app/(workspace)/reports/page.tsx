import { redirect } from "next/navigation";
import {
  ReportsWorkspace,
  type EventMatrixRow,
  type SavedReportView,
  type TemplateView,
} from "@/components/reports/reports-workspace";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/constants/roles";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { computeEventHealth } from "@/lib/services/event-health";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const clubId = auth.activeClub.id;
  const [
    members,
    { data: events },
    { data: tasks },
    { data: blockers },
    { data: reports },
    { data: templates },
  ] = await Promise.all([
    fetchClubMembersWithProfiles(supabase, clubId),
    supabase
      .from("events")
      .select("id, title, category")
      .eq("club_id", clubId)
      .order("starts_at", { ascending: true }),
    supabase
      .from("tasks")
      .select("id, event_id, status, due_date")
      .eq("club_id", clubId),
    supabase
      .from("blockers")
      .select("id, event_id, status, urgency")
      .eq("club_id", clubId),
    supabase
      .from("event_reports")
      .select("*")
      .eq("club_id", clubId)
      .order("created_at", { ascending: false }),
    supabase
      .from("event_templates")
      .select("*")
      .or(`club_id.is.null,club_id.eq.${clubId}`)
      .order("created_at", { ascending: false }),
  ]);

  const memberMap = new Map(members.map((m) => [m.id, m.fullName]));
  const eventMap = new Map((events ?? []).map((e) => [e.id, e.title]));

  const eventMatrix: EventMatrixRow[] = (events ?? []).map((ev) => {
    const health = computeEventHealth(
      (tasks ?? []).filter((t) => t.event_id === ev.id),
      (blockers ?? []).filter((b) => b.event_id === ev.id)
    );
    return {
      id: ev.id,
      title: ev.title,
      category: ev.category,
      totalTasks: health.totalTasks,
      completedTasks: health.completedTasks,
      pendingTasks: health.pendingTasks,
      overdueTasks: health.overdueTasks,
      unresolvedBlockers: health.unresolvedBlockers,
      completionPercentage: health.completionPercentage,
      healthStatus: health.healthStatus,
    };
  });

  const savedReports: SavedReportView[] = (reports ?? []).map((r) => ({
    id: r.id,
    eventId: r.event_id,
    eventTitle: eventMap.get(r.event_id) ?? "Club Event",
    healthStatus: r.health_status,
    summaryMarkdown: r.summary_markdown,
    isAiGenerated: r.is_ai_generated,
    authorName: r.generated_by
      ? memberMap.get(r.generated_by) ?? "Secretary"
      : "System",
    createdAt: r.created_at,
  }));

  const templateViews: TemplateView[] = (templates ?? []).map((tpl) => ({
    id: tpl.id,
    name: tpl.name,
    category: tpl.category,
    description: tpl.description,
    isGlobal: tpl.club_id === null,
    checklistCount: Array.isArray(tpl.default_checklist)
      ? tpl.default_checklist.length
      : 0,
    tasksCount: Array.isArray(tpl.default_tasks) ? tpl.default_tasks.length : 0,
  }));

  const role = auth.activeMembership.role;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Reports, Exports &amp; Templates
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor event health, export verified club records, and standardize
          recurring events for {auth.activeClub.name}.
        </p>
      </div>

      <ReportsWorkspace
        eventMatrix={eventMatrix}
        savedReports={savedReports}
        templates={templateViews}
        canGenerateReports={hasPermission(role, "reports:generate")}
        canManageEvents={hasPermission(role, "events:manage")}
      />
    </div>
  );
}
