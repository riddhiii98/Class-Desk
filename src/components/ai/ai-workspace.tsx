"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  FileText,
  KeyRound,
  ListTodo,
  Loader2,
  Sparkles,
} from "lucide-react";
import {
  approveAiEventPlanAction,
  approveAiTaskBreakdownAction,
  saveAiEventSummaryReportAction,
} from "@/actions/ai";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import type {
  AiBlockerAssistantSuggestion,
  AiEventPlanSuggestion,
  AiNarrativeSummarySuggestion,
  AiTaskBreakdownSuggestion,
} from "@/lib/ai/schemas";

type AiMode =
  | "event_planner"
  | "task_breakdown"
  | "blocker_assistant"
  | "event_summary"
  | "weekly_summary";

const TABS: { id: AiMode; label: string; icon: typeof Sparkles }[] = [
  { id: "event_planner", label: "Event Planner", icon: CalendarPlus },
  { id: "task_breakdown", label: "Task Breakdown", icon: ListTodo },
  { id: "blocker_assistant", label: "Blocker Assistant", icon: AlertTriangle },
  { id: "event_summary", label: "Event Summary", icon: FileText },
  { id: "weekly_summary", label: "Weekly Summary", icon: Sparkles },
];

export function AiWorkspace({
  aiConfigured,
  aiProvider,
  canUseAi,
  canSaveEvents,
  canSaveTasks,
  canSaveReports,
  events,
}: {
  aiConfigured: boolean;
  aiProvider: "gemini" | "openai";
  canUseAi: boolean;
  canSaveEvents: boolean;
  canSaveTasks: boolean;
  canSaveReports: boolean;
  events: { id: string; title: string }[];
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<AiMode>("event_planner");
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [resultEngine, setResultEngine] = React.useState<"llm" | "rule-based">(
    aiConfigured ? "llm" : "rule-based"
  );
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  // Event Planner inputs
  const [eventName, setEventName] = React.useState("");
  const [eventDescription, setEventDescription] = React.useState("");
  const [eventDate, setEventDate] = React.useState("");
  const [category, setCategory] = React.useState("Workshop");
  const [planResult, setPlanResult] =
    React.useState<AiEventPlanSuggestion | null>(null);
  const [selectedChecklist, setSelectedChecklist] = React.useState<boolean[]>(
    []
  );
  const [selectedTasks, setSelectedTasks] = React.useState<boolean[]>([]);

  // Task Breakdown inputs
  const [responsibility, setResponsibility] = React.useState("");
  const [breakdownEventId, setBreakdownEventId] = React.useState("");
  const [breakdownResult, setBreakdownResult] =
    React.useState<AiTaskBreakdownSuggestion | null>(null);
  const [selectedSubtasks, setSelectedSubtasks] = React.useState<boolean[]>([]);

  // Blocker Assistant
  const [blockerResult, setBlockerResult] =
    React.useState<AiBlockerAssistantSuggestion | null>(null);

  // Event & Weekly Summary
  const [summaryEventId, setSummaryEventId] = React.useState(
    events[0]?.id ?? ""
  );
  const [summaryResult, setSummaryResult] =
    React.useState<AiNarrativeSummarySuggestion | null>(null);

  async function callAi(body: Record<string, unknown>) {
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await response.json()) as {
        ok: boolean;
        message?: string;
        engine?: "llm" | "rule-based";
        suggestion?: unknown;
      };
      if (!response.ok || !json.ok) {
        setError(json.message ?? "AI request failed.");
        return null;
      }
      if (json.engine) setResultEngine(json.engine);
      return json.suggestion;
    } catch {
      setError("Network error while contacting CLUB DESK AI.");
      return null;
    } finally {
      setLoading(false);
    }
  }

  async function runEventPlanner(e: React.FormEvent) {
    e.preventDefault();
    const suggestion = (await callAi({
      mode: "event_planner",
      eventName,
      eventDescription,
      eventDate,
      category,
    })) as AiEventPlanSuggestion | null;

    if (suggestion) {
      setPlanResult(suggestion);
      setSelectedChecklist(suggestion.checklist.map(() => true));
      setSelectedTasks(suggestion.tasks.map(() => true));
    }
  }

  async function approveEventPlan() {
    if (!planResult) return;
    setSaving(true);
    setError(null);
    const res = await approveAiEventPlanAction({
      eventName,
      eventDescription,
      eventDate,
      category,
      checklist: planResult.checklist.filter((_, idx) => selectedChecklist[idx]),
      tasks: planResult.tasks.filter((_, idx) => selectedTasks[idx]),
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setSuccess(res.message);
    if (res.eventId) {
      router.push(`/events/${res.eventId}`);
      router.refresh();
    }
  }

  async function runTaskBreakdown(e: React.FormEvent) {
    e.preventDefault();
    const suggestion = (await callAi({
      mode: "task_breakdown",
      responsibility,
      eventId: breakdownEventId,
    })) as AiTaskBreakdownSuggestion | null;

    if (suggestion) {
      setBreakdownResult(suggestion);
      setSelectedSubtasks(suggestion.subtasks.map(() => true));
    }
  }

  async function approveTaskBreakdown() {
    if (!breakdownResult) return;
    const approved = breakdownResult.subtasks.filter(
      (_, idx) => selectedSubtasks[idx]
    );
    setSaving(true);
    setError(null);
    const res = await approveAiTaskBreakdownAction({
      eventId: breakdownEventId,
      subtasks: approved,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setSuccess(res.message);
    router.refresh();
  }

  async function runBlockerAssistant() {
    const suggestion = (await callAi({
      mode: "blocker_assistant",
    })) as AiBlockerAssistantSuggestion | null;
    if (suggestion) setBlockerResult(suggestion);
  }

  async function runEventSummary(e: React.FormEvent) {
    e.preventDefault();
    const suggestion = (await callAi({
      mode: "event_summary",
      eventId: summaryEventId,
    })) as AiNarrativeSummarySuggestion | null;
    if (suggestion) setSummaryResult(suggestion);
  }

  async function runWeeklySummary() {
    const suggestion = (await callAi({
      mode: "weekly_summary",
    })) as AiNarrativeSummarySuggestion | null;
    if (suggestion) setSummaryResult(suggestion);
  }

  async function saveSummaryReport() {
    if (!summaryResult || !summaryEventId) return;
    setSaving(true);
    const res = await saveAiEventSummaryReportAction({
      eventId: summaryEventId,
      summaryMarkdown: `# ${summaryResult.headline}\n\n${summaryResult.summaryMarkdown}\n\n## Recommended Actions\n${summaryResult.recommendedActions.map((a) => `- ${a}`).join("\n")}`,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setSuccess(res.message);
    router.refresh();
  }

  if (!canUseAi) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Read-Only Role Restriction</CardTitle>
          <CardDescription>
            Only Club Admins and Team Leaders can run or save CLUB DESK AI
            actions. All club views remain readable to you.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {!aiConfigured ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-primary" />
              Rule-Based Workspace Engine Active
            </CardTitle>
            <CardDescription>
              All 5 assistant tools are working now using deterministic
              workspace rules and live database records. Add{" "}
              <code>
                {aiProvider === "openai" ? "OPENAI_API_KEY" : "GEMINI_API_KEY"}
              </code>{" "}
              in <code>.env.local</code> anytime to upgrade to live LLM
              generation.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      {/* Feature Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = mode === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setMode(t.id);
                setError(null);
                setSuccess(null);
              }}
              className={
                active
                  ? "inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
                  : "inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
              }
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {success ? (
        <div className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 p-3 text-xs text-success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      ) : null}

      {/* 1. AI EVENT PLANNER */}
      {mode === "event_planner" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>AI Event Planner</CardTitle>
              <CardDescription>
                Generate a structured checklist and task plan—reviewed and
                approved by you before saving.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={runEventPlanner} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ai-ev-name">Event Name</Label>
                  <Input
                    id="ai-ev-name"
                    required
                    placeholder="e.g., Spring Hackathon 2027"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ai-ev-cat">Category</Label>
                    <Input
                      id="ai-ev-cat"
                      required
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ai-ev-date">Event Date</Label>
                    <Input
                      id="ai-ev-date"
                      type="datetime-local"
                      required
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ai-ev-desc">Event Description</Label>
                  <Textarea
                    id="ai-ev-desc"
                    required
                    placeholder="Expected participants, format, sponsors, venue needs..."
                    value={eventDescription}
                    onChange={(e) => setEventDescription(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating Plan...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Suggest Event Plan
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Suggested Plan Preview</CardTitle>
                <Badge variant="secondary">
                  {resultEngine === "llm"
                    ? "AI Suggestion · Unsaved"
                    : "Rule-Based Suggestion · Unsaved"}
                </Badge>
              </div>
              <CardDescription>
                Select the checklist items and tasks you approve to create.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!planResult ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  Submit event details to preview AI-suggested preparation items.
                </p>
              ) : (
                <div className="space-y-5">
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                      Preparation Checklist
                    </p>
                    <div className="space-y-1.5">
                      {planResult.checklist.map((item, idx) => (
                        <label
                          key={`${item}-${idx}`}
                          className="flex items-center gap-2.5 rounded-lg border border-border p-2.5 text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(selectedChecklist[idx])}
                            onChange={(e) =>
                              setSelectedChecklist((prev) =>
                                prev.map((v, i) =>
                                  i === idx ? e.target.checked : v
                                )
                              )
                            }
                          />
                          <span>{item}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                      Suggested Tasks
                    </p>
                    <div className="space-y-2">
                      {planResult.tasks.map((t, idx) => (
                        <label
                          key={`${t.title}-${idx}`}
                          className="flex items-start justify-between gap-3 rounded-lg border border-border p-3 text-xs"
                        >
                          <div className="flex items-start gap-2.5">
                            <input
                              type="checkbox"
                              className="mt-0.5"
                              checked={Boolean(selectedTasks[idx])}
                              onChange={(e) =>
                                setSelectedTasks((prev) =>
                                  prev.map((v, i) =>
                                    i === idx ? e.target.checked : v
                                  )
                                )
                              }
                            />
                            <div>
                              <p className="font-semibold text-foreground">
                                {t.title}
                              </p>
                              <p className="text-muted-foreground">
                                Suggested Lead: {t.suggestedResponsibility} ·{" "}
                                {t.daysBeforeEvent}d before event
                              </p>
                            </div>
                          </div>
                          <StatusBadge value={t.priority} />
                        </label>
                      ))}
                    </div>
                  </div>

                  {canSaveEvents ? (
                    <Button
                      type="button"
                      disabled={saving}
                      onClick={approveEventPlan}
                    >
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      Approve &amp; Save Event + Tasks
                    </Button>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Only Admins or Team Leaders can create events from
                      assistant plans.
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* 2. AI TASK BREAKDOWN */}
      {mode === "task_breakdown" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>AI Task Breakdown</CardTitle>
              <CardDescription>
                Split a broad responsibility into small, assignable subtasks.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={runTaskBreakdown} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ai-tb-event">Target Event (optional)</Label>
                  <Select
                    id="ai-tb-event"
                    value={breakdownEventId}
                    onChange={(e) => setBreakdownEventId(e.target.value)}
                  >
                    <option value="">General Club Tasks</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ai-tb-resp">Large Responsibility</Label>
                  <Textarea
                    id="ai-tb-resp"
                    required
                    placeholder="e.g., Manage end-to-end sponsorship outreach and booth logistics for Tech Fest"
                    value={responsibility}
                    onChange={(e) => setResponsibility(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Break Into Subtasks
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Suggested Subtasks</CardTitle>
                <Badge variant="secondary">
                  {resultEngine === "llm"
                    ? "AI Suggestion · Unsaved"
                    : "Rule-Based Suggestion · Unsaved"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {!breakdownResult ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  Describe a responsibility to preview suggested subtasks.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    {breakdownResult.subtasks.map((st, idx) => (
                      <label
                        key={`${st.title}-${idx}`}
                        className="flex items-start justify-between gap-3 rounded-lg border border-border p-3 text-xs"
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={Boolean(selectedSubtasks[idx])}
                            onChange={(e) =>
                              setSelectedSubtasks((prev) =>
                                prev.map((v, i) =>
                                  i === idx ? e.target.checked : v
                                )
                              )
                            }
                          />
                          <div>
                            <p className="font-semibold text-foreground">
                              {st.title}
                            </p>
                            {st.description ? (
                              <p className="text-muted-foreground">
                                {st.description}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <StatusBadge value={st.priority} />
                      </label>
                    ))}
                  </div>
                  {canSaveTasks ? (
                    <Button
                      type="button"
                      disabled={saving}
                      onClick={approveTaskBreakdown}
                    >
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      Approve &amp; Save Subtasks
                    </Button>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* 3. AI BLOCKER ASSISTANT */}
      {mode === "blocker_assistant" ? (
        <Card>
          <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>AI Blocker Assistant</CardTitle>
              <CardDescription>
                Analyzes unresolved blockers in your club and suggests concrete
                unblocking steps.
              </CardDescription>
            </div>
            <Button
              type="button"
              disabled={loading}
              onClick={runBlockerAssistant}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Analyze Open Blockers
            </Button>
          </CardHeader>
          <CardContent>
            {!blockerResult ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Click &quot;Analyze Open Blockers&quot; to generate AI triage
                guidance from live database records.
              </p>
            ) : (
              <div className="space-y-4">
                <Badge variant="secondary">AI-Generated Guidance</Badge>
                <p className="text-sm text-foreground">{blockerResult.overview}</p>
                <div className="space-y-3">
                  {blockerResult.recommendations.map((rec) => (
                    <div
                      key={rec.blockerTitle}
                      className="rounded-lg border border-border p-3.5 text-xs"
                    >
                      <p className="font-semibold text-foreground">
                        {rec.blockerTitle}
                      </p>
                      <ul className="mt-2 list-inside list-disc space-y-1 text-muted-foreground">
                        {rec.suggestedNextSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* 4 & 5. AI EVENT SUMMARY & WEEKLY SUMMARY */}
      {mode === "event_summary" || mode === "weekly_summary" ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {mode === "event_summary"
                ? "AI Event Summary"
                : "AI Weekly Club Summary"}
            </CardTitle>
            <CardDescription>
              {mode === "event_summary"
                ? "Synthesizes verified completed, pending, overdue, and blocker records into an event briefing."
                : "Generates a 7-day digest of club activity, upcoming events, and unresolved blockers."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {mode === "event_summary" ? (
              <form
                onSubmit={runEventSummary}
                className="flex flex-wrap items-center gap-3"
              >
                <Select
                  aria-label="Select event to summarize"
                  className="max-w-xs"
                  value={summaryEventId}
                  onChange={(e) => setSummaryEventId(e.target.value)}
                >
                  {events.length === 0 ? (
                    <option value="">No events available</option>
                  ) : (
                    events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))
                  )}
                </Select>
                <Button
                  type="submit"
                  disabled={loading || !summaryEventId}
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Generate Event Summary
                </Button>
              </form>
            ) : (
              <Button
                type="button"
                disabled={loading}
                onClick={runWeeklySummary}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Generate Weekly Digest
              </Button>
            )}

            {summaryResult ? (
              <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-foreground">
                    {summaryResult.headline}
                  </h3>
                  <Badge variant="secondary">AI-Generated Draft</Badge>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {summaryResult.summaryMarkdown}
                </p>
                {summaryResult.recommendedActions.length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold uppercase text-muted-foreground">
                      Recommended Next Actions
                    </p>
                    <ul className="mt-1.5 list-inside list-disc space-y-1 text-xs text-foreground">
                      {summaryResult.recommendedActions.map((act) => (
                        <li key={act}>{act}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {mode === "event_summary" && canSaveReports && summaryEventId ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={saving}
                    onClick={saveSummaryReport}
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Approve &amp; Save to Reports
                  </Button>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
