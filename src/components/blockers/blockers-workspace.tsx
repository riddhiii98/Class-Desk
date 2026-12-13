"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
} from "lucide-react";
import {
  reportBlockerAction,
  updateBlockerResolutionAction,
} from "@/actions/blockers";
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
import type { ClubMemberOption } from "@/lib/queries/club-data";
import type { BlockerStatus, BlockerUrgency } from "@/lib/supabase/types";
import { BLOCKER_STATUSES, BLOCKER_URGENCIES } from "@/lib/validation/workspace";

export interface BlockerItemView {
  id: string;
  title: string;
  description: string;
  urgency: BlockerUrgency;
  status: BlockerStatus;
  eventTitle: string | null;
  taskTitle: string | null;
  reporterName: string;
  ownerId: string | null;
  ownerName: string | null;
  resolutionNotes: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export function BlockersWorkspace({
  blockers,
  events,
  tasks,
  members,
  canReport,
  canResolve,
}: {
  blockers: BlockerItemView[];
  events: { id: string; title: string }[];
  tasks: { id: string; title: string }[];
  members: ClubMemberOption[];
  canReport: boolean;
  canResolve: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"unresolved" | "resolved" | "all">(
    "unresolved"
  );
  const [showReport, setShowReport] = React.useState(false);

  // Report form
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [eventId, setEventId] = React.useState("");
  const [taskId, setTaskId] = React.useState("");
  const [urgency, setUrgency] = React.useState<BlockerUrgency>("high");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const visibleBlockers = React.useMemo(() => {
    if (tab === "unresolved") return blockers.filter((b) => b.status !== "resolved");
    if (tab === "resolved") return blockers.filter((b) => b.status === "resolved");
    return blockers;
  }, [blockers, tab]);

  async function handleReport(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await reportBlockerAction({
      title,
      description,
      eventId,
      taskId,
      urgency,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setTitle("");
    setDescription("");
    setEventId("");
    setTaskId("");
    setShowReport(false);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border bg-card p-1">
          {(
            [
              { id: "unresolved", label: "Unresolved" },
              { id: "resolved", label: "Resolved" },
              { id: "all", label: "All" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={
                tab === item.id
                  ? "rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  : "rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              }
            >
              {item.label}
            </button>
          ))}
        </div>

        {canReport ? (
          <Button size="sm" onClick={() => setShowReport((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showReport ? "Close Form" : "Report Blocker"}
          </Button>
        ) : null}
      </div>

      {showReport && canReport ? (
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle>Report a Blocker</CardTitle>
            <CardDescription>
              Escalate bottlenecks immediately so leads and secretaries can
              unblock you.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleReport} className="space-y-4">
              {error ? (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="blk-title">Blocker Title</Label>
                  <Input
                    id="blk-title"
                    required
                    placeholder="e.g., Auditorium sound system quote pending approval"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="blk-urgency">Urgency</Label>
                  <Select
                    id="blk-urgency"
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as BlockerUrgency)}
                  >
                    {BLOCKER_URGENCIES.map((u) => (
                      <option key={u} value={u}>
                        {u.charAt(0).toUpperCase() + u.slice(1)}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="blk-desc">Problem Description</Label>
                <Textarea
                  id="blk-desc"
                  required
                  placeholder="What is blocked, who/what is needed to unblock it, and impact on deadline..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="blk-event">Related Event (optional)</Label>
                  <Select
                    id="blk-event"
                    value={eventId}
                    onChange={(e) => setEventId(e.target.value)}
                  >
                    <option value="">None</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="blk-task">Related Task (optional)</Label>
                  <Select
                    id="blk-task"
                    value={taskId}
                    onChange={(e) => setTaskId(e.target.value)}
                  >
                    <option value="">None</option>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <Button type="submit" variant="destructive" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Reporting...
                  </>
                ) : (
                  "Submit Blocker"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {visibleBlockers.length === 0 ? (
        <EmptyState
          icon={tab === "unresolved" ? CheckCircle2 : AlertTriangle}
          title={
            tab === "unresolved"
              ? "No unresolved blockers"
              : "No blockers found in this view"
          }
          description="When members encounter missing approvals, vendor delays, or resource gaps, reported blockers appear here."
        />
      ) : (
        <div className="space-y-4">
          {visibleBlockers.map((b) => (
            <BlockerCard
              key={b.id}
              blocker={b}
              members={members}
              canResolve={canResolve}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function BlockerCard({
  blocker,
  members,
  canResolve,
}: {
  blocker: BlockerItemView;
  members: ClubMemberOption[];
  canResolve: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = React.useState<BlockerStatus>(blocker.status);
  const [ownerId, setOwnerId] = React.useState(blocker.ownerId ?? "");
  const [notes, setNotes] = React.useState(blocker.resolutionNotes ?? "");
  const [saving, setSaving] = React.useState(false);

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await updateBlockerResolutionAction({
      blockerId: blocker.id,
      status,
      ownerId,
      resolutionNotes: notes,
    });
    setSaving(false);
    router.refresh();
  }

  return (
    <Card
      className={
        blocker.status !== "resolved"
          ? "border-destructive/30"
          : "border-success/30"
      }
    >
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">{blocker.title}</CardTitle>
            <CardDescription className="mt-1">
              Reported by {blocker.reporterName}{" "}
              {formatDistanceToNow(new Date(blocker.createdAt), {
                addSuffix: true,
              })}
              {blocker.eventTitle ? ` · Event: ${blocker.eventTitle}` : ""}
              {blocker.taskTitle ? ` · Task: ${blocker.taskTitle}` : ""}
            </CardDescription>
          </div>
          <div className="flex items-center gap-1.5">
            <StatusBadge value={blocker.urgency} />
            <StatusBadge value={blocker.status} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="whitespace-pre-wrap text-sm text-foreground">
          {blocker.description}
        </p>

        {canResolve ? (
          <form
            onSubmit={handleUpdate}
            className="space-y-3 rounded-lg border border-border bg-muted/30 p-3.5"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Resolution Status</Label>
                <Select
                  className="h-9 text-xs"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BlockerStatus)}
                >
                  {BLOCKER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace("_", " ")}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Assigned Resolution Owner</Label>
                <Select
                  className="h-9 text-xs"
                  value={ownerId}
                  onChange={(e) => setOwnerId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Resolution Notes</Label>
              <Input
                className="h-9 text-xs"
                placeholder="Document next steps or how this blocker was resolved..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <Button type="submit" size="sm" variant="outline" disabled={saving}>
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                "Update Resolution"
              )}
            </Button>
          </form>
        ) : blocker.resolutionNotes ? (
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs">
            <p className="font-semibold text-foreground">
              Resolution Notes {blocker.ownerName ? `(Owner: ${blocker.ownerName})` : ""}:
            </p>
            <p className="mt-1 text-muted-foreground">{blocker.resolutionNotes}</p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
