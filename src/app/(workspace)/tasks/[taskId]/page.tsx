import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { ArrowLeft, History } from "lucide-react";
import {
  TaskAttachmentsPanel,
  TaskCommentsPanel,
  TaskEditPanel,
} from "@/components/tasks/task-detail-panels";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { getAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/constants/roles";
import { fetchClubMembersWithProfiles } from "@/lib/queries/club-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  const { taskId } = await params;
  const auth = await getAuthContext();
  if (!auth.user) redirect("/login");
  if (!auth.activeClub || !auth.activeMembership) redirect("/onboarding");

  const supabase = await createServerSupabaseClient();
  if (!supabase) redirect("/setup");

  const clubId = auth.activeClub.id;
  const [
    { data: task },
    members,
    { data: events },
    { data: teams },
    { data: comments },
    { data: attachments },
    { data: history },
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .eq("id", taskId)
      .eq("club_id", clubId)
      .maybeSingle(),
    fetchClubMembersWithProfiles(supabase, clubId),
    supabase.from("events").select("id, title").eq("club_id", clubId),
    supabase.from("teams").select("id, name").eq("club_id", clubId),
    supabase
      .from("task_comments")
      .select("*")
      .eq("club_id", clubId)
      .eq("task_id", taskId)
      .order("created_at", { ascending: false }),
    supabase
      .from("task_attachments")
      .select("*")
      .eq("club_id", clubId)
      .eq("task_id", taskId)
      .order("created_at", { ascending: false }),
    supabase
      .from("activity_logs")
      .select("id, summary, created_at")
      .eq("club_id", clubId)
      .eq("entity_id", taskId)
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  if (!task) notFound();

  const memberMap = new Map(members.map((m) => [m.id, m.fullName]));
  const canAssign = hasPermission(auth.activeMembership.role, "tasks:assign");
  const isAssignee = false;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/tasks"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Tasks
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {task.title}
          </h1>
          <StatusBadge value={task.priority} />
          <StatusBadge value={task.status} />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Created {formatDistanceToNow(new Date(task.created_at), { addSuffix: true })} ·
          Updated {formatDistanceToNow(new Date(task.updated_at), { addSuffix: true })}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Task Details &amp; Ownership</CardTitle>
            </CardHeader>
            <CardContent>
              <TaskEditPanel
                task={{
                  id: task.id,
                  title: task.title,
                  description: task.description,
                  eventId: task.event_id,
                  teamId: task.team_id,
                  assigneeId: task.assignee_id,
                  priority: task.priority,
                  status: task.status,
                  startDate: task.start_date,
                  dueDate: task.due_date,
                }}
                events={events ?? []}
                teams={teams ?? []}
                members={members}
                canAssign={canAssign}
                isAssignee={isAssignee}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Comments</CardTitle>
              <CardDescription>
                Keep task discussions anchored here instead of group chats.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TaskCommentsPanel
                taskId={task.id}
                canEdit={canAssign}
                comments={(comments ?? []).map((c) => ({
                  id: c.id,
                  authorName: c.author_id
                    ? memberMap.get(c.author_id) ?? "Member"
                    : "Member",
                  body: c.body,
                  createdAt: c.created_at,
                }))}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Attachments</CardTitle>
              <CardDescription>
                Up to 25 MB per file (PDF, image, CSV, DOCX, XLSX, TXT).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TaskAttachmentsPanel
                taskId={task.id}
                canEdit={canAssign}
                attachments={(attachments ?? []).map((a) => ({
                  id: a.id,
                  fileName: a.file_name,
                  sizeBytes: a.size_bytes,
                  createdAt: a.created_at,
                }))}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-4 w-4 text-primary" />
                Activity History
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(history ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">No history logged.</p>
              ) : (
                <ul className="space-y-2.5 text-xs">
                  {(history ?? []).map((h) => (
                    <li
                      key={h.id}
                      className="flex items-center justify-between gap-2 border-b border-border pb-2 last:border-0 last:pb-0"
                    >
                      <span className="text-foreground">{h.summary}</span>
                      <span className="shrink-0 text-muted-foreground">
                        {formatDistanceToNow(new Date(h.created_at), {
                          addSuffix: true,
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
