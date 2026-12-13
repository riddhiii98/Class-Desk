"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Paperclip,
  Send,
  Trash2,
} from "lucide-react";
import {
  addTaskCommentAction,
  deleteTaskAction,
  updateTaskAction,
  updateTaskStatusAction,
  uploadTaskAttachmentAction,
} from "@/actions/tasks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ClubMemberOption } from "@/lib/queries/club-data";
import type { TaskPriority, TaskStatus } from "@/lib/supabase/types";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/validation/workspace";

function toLocalDatetimeValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TaskEditPanel({
  task,
  events,
  teams,
  members,
  canAssign,
  isAssignee,
}: {
  task: {
    id: string;
    title: string;
    description: string | null;
    eventId: string | null;
    teamId: string | null;
    assigneeId: string | null;
    priority: TaskPriority;
    status: TaskStatus;
    startDate: string | null;
    dueDate: string | null;
  };
  events: { id: string; title: string }[];
  teams: { id: string; name: string }[];
  members: ClubMemberOption[];
  canAssign: boolean;
  isAssignee: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState(task.title);
  const [description, setDescription] = React.useState(task.description ?? "");
  const [eventId, setEventId] = React.useState(task.eventId ?? "");
  const [teamId, setTeamId] = React.useState(task.teamId ?? "");
  const [assigneeId, setAssigneeId] = React.useState(task.assigneeId ?? "");
  const [priority, setPriority] = React.useState<TaskPriority>(task.priority);
  const [status, setStatus] = React.useState<TaskStatus>(task.status);
  const [startDate, setStartDate] = React.useState(task.startDate ?? "");
  const [dueDate, setDueDate] = React.useState(toLocalDatetimeValue(task.dueDate));
  const [saving, setSaving] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = canAssign
      ? await updateTaskAction(task.id, {
          title,
          description,
          eventId,
          teamId,
          assigneeId,
          priority,
          status,
          startDate,
          dueDate,
        })
      : await updateTaskStatusAction(task.id, status);

    setSaving(false);
    setFeedback({ type: res.ok ? "success" : "error", message: res.message });
    if (res.ok) router.refresh();
  }

  async function handleDelete() {
    setSaving(true);
    const res = await deleteTaskAction(task.id);
    setSaving(false);
    if (res.ok) {
      router.push("/tasks");
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {feedback ? (
        <div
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="td-title">Title</Label>
          <Input
            id="td-title"
            disabled={!canAssign}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="td-status">Status</Label>
          <Select
            id="td-status"
            disabled={!canAssign && !isAssignee}
            value={status}
            onChange={(e) => setStatus(e.target.value as TaskStatus)}
          >
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace("_", " ")}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="td-desc">Description</Label>
        <Textarea
          id="td-desc"
          disabled={!canAssign}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="td-owner">Owner</Label>
          <Select
            id="td-owner"
            disabled={!canAssign}
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="td-event">Event</Label>
          <Select
            id="td-event"
            disabled={!canAssign}
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
          >
            <option value="">General Club Task</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="td-team">Team</Label>
          <Select
            id="td-team"
            disabled={!canAssign}
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
          >
            <option value="">No specific team</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="td-priority">Priority</Label>
          <Select
            id="td-priority"
            disabled={!canAssign}
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
          >
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="td-start">Start Date</Label>
          <Input
            id="td-start"
            type="date"
            disabled={!canAssign}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="td-due">Due Date</Label>
          <Input
            id="td-due"
            type="datetime-local"
            disabled={!canAssign}
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        {canAssign || isAssignee ? (
          <Button type="submit" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : canAssign ? (
              "Save Task"
            ) : (
              "Update Status"
            )}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">
            Read-only view — only owners or leads can edit.
          </span>
        )}

        {canAssign ? (
          confirmDelete ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={saving}
                onClick={handleDelete}
              >
                Confirm Delete
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-destructive"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete Task
            </Button>
          )
        ) : null}
      </div>
    </form>
  );
}

export function TaskCommentsPanel({
  taskId,
  comments,
  canEdit,
}: {
  taskId: string;
  comments: {
    id: string;
    authorName: string;
    body: string;
    createdAt: string;
  }[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [body, setBody] = React.useState("");
  const [sending, setSending] = React.useState(false);

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    const res = await addTaskCommentAction({ taskId, body });
    setSending(false);
    if (res.ok) {
      setBody("");
      router.refresh();
    }
  }

  return (
    <div className="space-y-4">
      {canEdit ? (
        <form onSubmit={submitComment} className="flex gap-2">
          <Input
            placeholder="Add a status note or question..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={sending || !body.trim()}>
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      ) : (
        <p className="text-xs text-muted-foreground">
          Read-only view — only Club Admins or Team Leaders can post comments.
        </p>
      )}

      {comments.length === 0 ? (
        <p className="text-xs text-muted-foreground">No comments yet.</p>
      ) : (
        <ul className="space-y-2.5">
          {comments.map((c) => (
            <li
              key={c.id}
              className="rounded-lg border border-border bg-muted/30 p-3 text-xs"
            >
              <div className="flex items-center justify-between text-muted-foreground">
                <strong className="text-foreground">{c.authorName}</strong>
                <span>
                  {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}
                </span>
              </div>
              <p className="mt-1.5 whitespace-pre-wrap text-foreground">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TaskAttachmentsPanel({
  taskId,
  attachments,
  canEdit,
}: {
  taskId: string;
  attachments: {
    id: string;
    fileName: string;
    sizeBytes: number;
    createdAt: string;
  }[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const formData = new FormData(formEl);
    setError(null);
    setUploading(true);
    const res = await uploadTaskAttachmentAction(taskId, formData);
    setUploading(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    formEl.reset();
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {canEdit ? (
        <form onSubmit={handleUpload} className="flex flex-wrap items-center gap-2">
          <Input name="file" type="file" className="max-w-xs text-xs" />
          <Button type="submit" size="sm" variant="outline" disabled={uploading}>
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Paperclip className="h-4 w-4" />
            )}
            Upload
          </Button>
        </form>
      ) : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {attachments.length === 0 ? (
        <p className="text-xs text-muted-foreground">No files attached.</p>
      ) : (
        <ul className="space-y-1.5 text-xs">
          {attachments.map((att) => (
            <li
              key={att.id}
              className="flex items-center justify-between rounded-md border border-border px-3 py-2"
            >
              <span className="truncate font-medium text-foreground">
                {att.fileName}
              </span>
              <span className="text-muted-foreground">
                {Math.max(1, Math.round(att.sizeBytes / 1024))} KB
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
