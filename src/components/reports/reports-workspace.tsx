"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileBarChart2,
  FileText,
  Layers,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  createEventTemplateAction,
  deleteEventReportAction,
  generateEventReportAction,
  instantiateEventFromTemplateAction,
} from "@/actions/reports";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import type { EventHealthStatus } from "@/lib/services/event-health";

export interface EventMatrixRow {
  id: string;
  title: string;
  category: string;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  unresolvedBlockers: number;
  completionPercentage: number;
  healthStatus: EventHealthStatus;
}

export interface SavedReportView {
  id: string;
  eventId: string;
  eventTitle: string;
  healthStatus: string;
  summaryMarkdown: string;
  isAiGenerated: boolean;
  authorName: string;
  createdAt: string;
}

export interface TemplateView {
  id: string;
  name: string;
  category: string;
  description: string | null;
  isGlobal: boolean;
  checklistCount: number;
  tasksCount: number;
}

export function ReportsWorkspace({
  eventMatrix,
  savedReports,
  templates,
  canGenerateReports,
  canManageEvents,
}: {
  eventMatrix: EventMatrixRow[];
  savedReports: SavedReportView[];
  templates: TemplateView[];
  canGenerateReports: boolean;
  canManageEvents: boolean;
}) {
  const router = useRouter();
  const [selectedEventId, setSelectedEventId] = React.useState(
    eventMatrix[0]?.id ?? ""
  );
  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [expandedReportId, setExpandedReportId] = React.useState<string | null>(
    savedReports[0]?.id ?? null
  );

  // Template creator form
  const [showTplForm, setShowTplForm] = React.useState(false);
  const [tplName, setTplName] = React.useState("");
  const [tplCategory, setTplCategory] = React.useState("Workshop");
  const [tplDescription, setTplDescription] = React.useState("");
  const [tplChecklist, setTplChecklist] = React.useState("");
  const [tplTasks, setTplTasks] = React.useState("");

  // Template launcher
  const [launchTplId, setLaunchTplId] = React.useState("");
  const [launchDate, setLaunchDate] = React.useState("");
  const [launchVenue, setLaunchVenue] = React.useState("");

  async function handleGenerateReport(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEventId) return;
    setBusy(true);
    setFeedback(null);
    const res = await generateEventReportAction(selectedEventId);
    setBusy(false);
    setFeedback({ type: res.ok ? "success" : "error", message: res.message });
    if (res.ok) {
      if (res.reportId) setExpandedReportId(res.reportId);
      router.refresh();
    }
  }

  async function handleDeleteReport(id: string) {
    await deleteEventReportAction(id);
    router.refresh();
  }

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const res = await createEventTemplateAction({
      name: tplName,
      category: tplCategory,
      description: tplDescription,
      checklistLines: tplChecklist,
      taskLines: tplTasks,
    });
    setBusy(false);
    setFeedback({ type: res.ok ? "success" : "error", message: res.message });
    if (res.ok) {
      setTplName("");
      setTplDescription("");
      setTplChecklist("");
      setTplTasks("");
      setShowTplForm(false);
      router.refresh();
    }
  }

  async function handleLaunchTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!launchTplId || !launchDate) return;
    setBusy(true);
    setFeedback(null);
    const res = await instantiateEventFromTemplateAction({
      templateId: launchTplId,
      startsAt: launchDate,
      venue: launchVenue,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: "error", message: res.message });
      return;
    }
    if (res.eventId) {
      router.push(`/events/${res.eventId}`);
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role="alert"
          className={
            feedback.type === "error"
              ? "flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              : "flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 p-3 text-xs text-success"
          }
        >
          {feedback.type === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      {/* Export Bar + Report Generator */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Generate Event Progress Report</CardTitle>
            <CardDescription>
              Produces a deterministic Markdown snapshot from live tasks,
              deadlines, and blockers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {canGenerateReports ? (
              <form
                onSubmit={handleGenerateReport}
                className="flex flex-wrap items-center gap-3"
              >
                <Select
                  aria-label="Select event for report"
                  className="max-w-xs"
                  value={selectedEventId}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                >
                  {eventMatrix.length === 0 ? (
                    <option value="">No events available</option>
                  ) : (
                    eventMatrix.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))
                  )}
                </Select>
                <Button type="submit" disabled={busy || !selectedEventId}>
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileBarChart2 className="h-4 w-4" />
                  )}
                  Generate &amp; Save Report
                </Button>
              </form>
            ) : (
              <p className="text-xs text-muted-foreground">
                Admins and Secretaries can generate official event progress
                reports.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>CSV Data Exports</CardTitle>
            <CardDescription>
              Download club events or task assignments for spreadsheets.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <a
              href="/api/reports/export?format=csv&scope=events"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              Export Events CSV
            </a>
            <a
              href="/api/reports/export?format=csv&scope=tasks"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <Download className="h-3.5 w-3.5 text-secondary" />
              Export Tasks CSV
            </a>
          </CardContent>
        </Card>
      </div>

      {/* Live Event Health Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>Event Health Matrix</CardTitle>
          <CardDescription>
            Transparent health rules: At Risk (&ge; 1 high/critical blocker or
            &ge; 3 overdue tasks), Needs Attention (any overdue task or open
            blocker), else On Track.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {eventMatrix.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No events created yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Tasks</th>
                    <th className="px-4 py-3">Overdue</th>
                    <th className="px-4 py-3">Open Blockers</th>
                    <th className="px-4 py-3">Completion</th>
                    <th className="px-4 py-3">Health</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {eventMatrix.map((ev) => (
                    <tr key={ev.id}>
                      <td className="px-4 py-3 font-medium text-foreground">
                        {ev.title}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {ev.completedTasks} / {ev.totalTasks}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {ev.overdueTasks > 0 ? (
                          <Badge variant="destructive">{ev.overdueTasks}</Badge>
                        ) : (
                          "0"
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {ev.unresolvedBlockers > 0 ? (
                          <Badge variant="warning">
                            {ev.unresolvedBlockers}
                          </Badge>
                        ) : (
                          "0"
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {ev.completionPercentage}%
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge value={ev.healthStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Saved Reports Archive */}
      <Card>
        <CardHeader>
          <CardTitle>Saved Event Reports</CardTitle>
          <CardDescription>
            Historical progress snapshots stored in PostgreSQL with Markdown
            download.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {savedReports.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No saved reports yet"
              description="Generate a progress report above or save an AI event briefing to archive it here."
            />
          ) : (
            <div className="space-y-3">
              {savedReports.map((rep) => {
                const expanded = expandedReportId === rep.id;
                return (
                  <div
                    key={rep.id}
                    className="rounded-lg border border-border bg-background p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">
                            {rep.eventTitle}
                          </span>
                          <StatusBadge value={rep.healthStatus} />
                          <Badge
                            variant={rep.isAiGenerated ? "secondary" : "muted"}
                          >
                            {rep.isAiGenerated ? "AI-Assisted" : "Deterministic"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Generated by {rep.authorName}{" "}
                          {formatDistanceToNow(new Date(rep.createdAt), {
                            addSuffix: true,
                          })}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setExpandedReportId(expanded ? null : rep.id)
                          }
                        >
                          {expanded ? "Hide" : "Preview"}
                        </Button>
                        <a
                          href={`/api/reports/export?format=markdown&reportId=${rep.id}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                        >
                          <Download className="h-3.5 w-3.5" />
                          .md
                        </a>
                        {canGenerateReports ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteReport(rep.id)}
                            aria-label="Delete report"
                          >
                            <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {expanded ? (
                      <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-md border border-border bg-card p-3 font-mono text-xs text-foreground">
                        {rep.summaryMarkdown}
                      </pre>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reusable Event Templates */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              Reusable Event Templates
            </CardTitle>
            <CardDescription>
              Standardize recurring hackathons, workshops, and club orientations.
            </CardDescription>
          </div>
          {canManageEvents ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowTplForm((v) => !v)}
            >
              <Plus className="h-4 w-4" />
              {showTplForm ? "Close" : "New Template"}
            </Button>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-5">
          {showTplForm && canManageEvents ? (
            <form
              onSubmit={handleCreateTemplate}
              className="space-y-3 rounded-lg border border-border bg-muted/30 p-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Template Name</Label>
                  <Input
                    required
                    placeholder="e.g., Freshers Orientation"
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Category</Label>
                  <Input
                    required
                    value={tplCategory}
                    onChange={(e) => setTplCategory(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Description</Label>
                <Input
                  placeholder="Standard checklist and starter tasks..."
                  value={tplDescription}
                  onChange={(e) => setTplDescription(e.target.value)}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">
                    Checklist Items (one per line)
                  </Label>
                  <Textarea
                    placeholder={"Book auditorium\nTest projector"}
                    value={tplChecklist}
                    onChange={(e) => setTplChecklist(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Starter Tasks (one per line)</Label>
                  <Textarea
                    placeholder={"Design poster\nSend RSVP form"}
                    value={tplTasks}
                    onChange={(e) => setTplTasks(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" size="sm" disabled={busy}>
                Save Template
              </Button>
            </form>
          ) : null}

          {templates.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No templates saved yet. Create one above or run{" "}
              <code>supabase/seed.sql</code> for global starter templates.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-lg border border-border p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {tpl.name}
                    </span>
                    <Badge variant={tpl.isGlobal ? "secondary" : "outline"}>
                      {tpl.isGlobal ? "Global" : "Club"}
                    </Badge>
                  </div>
                  {tpl.description ? (
                    <p className="mt-1 text-muted-foreground">
                      {tpl.description}
                    </p>
                  ) : null}
                  <p className="mt-2 text-muted-foreground">
                    {tpl.checklistCount} checklist items · {tpl.tasksCount}{" "}
                    starter tasks
                  </p>
                </div>
              ))}
            </div>
          )}

          {canManageEvents && templates.length > 0 ? (
            <form
              onSubmit={handleLaunchTemplate}
              className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-muted/20 p-4"
            >
              <div className="space-y-1">
                <Label className="text-xs">Launch Event from Template</Label>
                <Select
                  className="h-9 w-52 text-xs"
                  value={launchTplId}
                  onChange={(e) => setLaunchTplId(e.target.value)}
                >
                  <option value="">Choose template...</option>
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Start Date &amp; Time</Label>
                <Input
                  type="datetime-local"
                  className="h-9 text-xs"
                  value={launchDate}
                  onChange={(e) => setLaunchDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Venue (optional)</Label>
                <Input
                  className="h-9 w-40 text-xs"
                  placeholder="Auditorium"
                  value={launchVenue}
                  onChange={(e) => setLaunchVenue(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={busy || !launchTplId || !launchDate}
              >
                Create Event
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
