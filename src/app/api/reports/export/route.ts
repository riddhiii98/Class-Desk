import { NextResponse } from "next/server";
import { AuthorizationError, requireClubContext } from "@/lib/auth/guards";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import {
  buildCsvDocument,
  sanitizeExportFilename,
} from "@/lib/services/export";
import { computeEventHealth } from "@/lib/services/event-health";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const ctx = await requireClubContext();
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { ok: false, message: "Supabase not configured." },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") ?? "csv";
    const clubId = ctx.activeClub.id;

    if (format === "markdown") {
      const reportId = searchParams.get("reportId");
      if (!reportId) {
        return NextResponse.json(
          { ok: false, message: "reportId is required for markdown export." },
          { status: 400 }
        );
      }

      const { data: report } = await supabase
        .from("event_reports")
        .select("id, summary_markdown, created_at")
        .eq("id", reportId)
        .eq("club_id", clubId)
        .maybeSingle();

      if (!report) {
        return NextResponse.json(
          { ok: false, message: "Report not found." },
          { status: 404 }
        );
      }

      const fileName = sanitizeExportFilename(
        `${ctx.activeClub.slug}-report-${report.created_at.slice(0, 10)}`,
        "md"
      );

      return new NextResponse(report.summary_markdown, {
        status: 200,
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${fileName}"`,
        },
      });
    }

    const scope = searchParams.get("scope") ?? "tasks";

    if (scope === "events") {
      const [{ data: events }, { data: tasks }, { data: blockers }] =
        await Promise.all([
          supabase
            .from("events")
            .select("*")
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
        ]);

      const rows = (events ?? []).map((ev) => {
        const health = computeEventHealth(
          (tasks ?? []).filter((t) => t.event_id === ev.id),
          (blockers ?? []).filter((b) => b.event_id === ev.id)
        );
        return [
          ev.title,
          ev.category,
          ev.starts_at,
          ev.venue ?? "",
          ev.status,
          health.totalTasks,
          health.completedTasks,
          health.overdueTasks,
          health.unresolvedBlockers,
          `${health.completionPercentage}%`,
          health.healthStatus,
        ];
      });

      const csv = buildCsvDocument(
        [
          "Event Title",
          "Category",
          "Start Time",
          "Venue",
          "Status",
          "Total Tasks",
          "Completed Tasks",
          "Overdue Tasks",
          "Open Blockers",
          "Completion %",
          "Health Status",
        ],
        rows
      );

      const fileName = sanitizeExportFilename(
        `${ctx.activeClub.slug}-events`,
        "csv"
      );

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${fileName}"`,
        },
      });
    }

    // Default CSV scope: tasks
    const [members, { data: tasks }, { data: events }] = await Promise.all([
      fetchClubMembersWithProfiles(supabase, clubId),
      supabase
        .from("tasks")
        .select("*")
        .eq("club_id", clubId)
        .order("due_date", { ascending: true, nullsFirst: false }),
      supabase.from("events").select("id, title").eq("club_id", clubId),
    ]);

    const memberMap = new Map(members.map((m) => [m.id, m.fullName]));
    const eventMap = new Map((events ?? []).map((e) => [e.id, e.title]));

    const rows = (tasks ?? []).map((t) => [
      t.title,
      t.event_id ? eventMap.get(t.event_id) ?? "" : "General",
      t.assignee_id ? memberMap.get(t.assignee_id) ?? "Member" : "Unassigned",
      t.priority,
      t.status,
      t.start_date ?? "",
      t.due_date ?? "",
      t.updated_at,
    ]);

    const csv = buildCsvDocument(
      [
        "Task Title",
        "Event",
        "Owner",
        "Priority",
        "Status",
        "Start Date",
        "Due Date",
        "Updated At",
      ],
      rows
    );

    const fileName = sanitizeExportFilename(
      `${ctx.activeClub.slug}-tasks`,
      "csv"
    );

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.code === "UNAUTHENTICATED" ? 401 : 403 }
      );
    }
    return NextResponse.json(
      { ok: false, message: "Export failed." },
      { status: 500 }
    );
  }
}
