"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, Plus, Trash2 } from "lucide-react";
import { createEventAction, updateEventAction } from "@/actions/events";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ClubMemberOption } from "@/lib/queries/club-data";
import { EVENT_STATUSES } from "@/lib/validation/workspace";

interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

interface EventFormProps {
  mode: "create" | "edit";
  eventId?: string;
  members: ClubMemberOption[];
  teams: { id: string; name: string }[];
  initial?: {
    title: string;
    description: string;
    category: string;
    startsAt: string;
    endsAt: string;
    venue: string;
    organizerId: string;
    status: (typeof EVENT_STATUSES)[number];
    teamIds: string[];
    checklist: ChecklistItem[];
  };
}

function toLocalDatetimeValue(iso: string | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EventForm({
  mode,
  eventId,
  members,
  teams,
  initial,
}: EventFormProps) {
  const router = useRouter();
  const [title, setTitle] = React.useState(initial?.title ?? "");
  const [description, setDescription] = React.useState(
    initial?.description ?? ""
  );
  const [category, setCategory] = React.useState(
    initial?.category ?? "General"
  );
  const [startsAt, setStartsAt] = React.useState(
    toLocalDatetimeValue(initial?.startsAt)
  );
  const [endsAt, setEndsAt] = React.useState(
    toLocalDatetimeValue(initial?.endsAt)
  );
  const [venue, setVenue] = React.useState(initial?.venue ?? "");
  const [organizerId, setOrganizerId] = React.useState(
    initial?.organizerId ?? ""
  );
  const [status, setStatus] = React.useState<(typeof EVENT_STATUSES)[number]>(
    initial?.status ?? "planning"
  );
  const [teamIds, setTeamIds] = React.useState<string[]>(
    initial?.teamIds ?? []
  );
  const [checklist, setChecklist] = React.useState<ChecklistItem[]>(
    initial?.checklist ?? []
  );
  const [newCheckItem, setNewCheckItem] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function toggleTeam(id: string) {
    setTeamIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function addChecklistItem() {
    const trimmed = newCheckItem.trim();
    if (!trimmed) return;
    setChecklist((prev) => [
      ...prev,
      { id: crypto.randomUUID(), label: trimmed, done: false },
    ]);
    setNewCheckItem("");
  }

  function removeChecklistItem(id: string) {
    setChecklist((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const payload = {
      title,
      description,
      category,
      startsAt,
      endsAt,
      venue,
      organizerId,
      status,
      teamIds,
      checklist,
    };

    const res =
      mode === "create"
        ? await createEventAction(payload)
        : await updateEventAction(eventId ?? "", payload);

    setSubmitting(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }

    const targetId =
      mode === "create" && "eventId" in res && res.eventId
        ? res.eventId
        : eventId;
    router.push(targetId ? `/events/${targetId}` : "/events");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="ev-title">Event Title</Label>
          <Input
            id="ev-title"
            required
            placeholder="e.g., Annual Tech Summit 2026"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ev-category">Category</Label>
          <Input
            id="ev-category"
            placeholder="Workshop / Hackathon / Cultural"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="ev-desc">Description</Label>
        <Textarea
          id="ev-desc"
          placeholder="Outline event goals, target audience, and key deliverables..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="ev-start">Start Date &amp; Time</Label>
          <Input
            id="ev-start"
            type="datetime-local"
            required
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ev-end">End Date &amp; Time (optional)</Label>
          <Input
            id="ev-end"
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="ev-venue">Venue</Label>
          <Input
            id="ev-venue"
            placeholder="Main Auditorium"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ev-organizer">Organizer</Label>
          <Select
            id="ev-organizer"
            value={organizerId}
            onChange={(e) => setOrganizerId(e.target.value)}
          >
            <option value="">Default (You)</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ev-status">Status</Label>
          <Select
            id="ev-status"
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as (typeof EVENT_STATUSES)[number])
            }
          >
            {EVENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {teams.length > 0 ? (
        <div className="space-y-2">
          <Label>Assigned Teams</Label>
          <div className="flex flex-wrap gap-2">
            {teams.map((t) => {
              const selected = teamIds.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTeam(t.id)}
                  className={
                    selected
                      ? "rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
                      : "rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-muted"
                  }
                >
                  {t.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="space-y-2">
        <Label>Preparation Checklist</Label>
        <div className="flex gap-2">
          <Input
            placeholder="e.g., Confirm auditorium booking"
            value={newCheckItem}
            onChange={(e) => setNewCheckItem(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addChecklistItem();
              }
            }}
          />
          <Button type="button" variant="outline" onClick={addChecklistItem}>
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </div>
        {checklist.length > 0 ? (
          <ul className="space-y-1.5 pt-1">
            {checklist.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs"
              >
                <span>{item.label}</span>
                <button
                  type="button"
                  onClick={() => removeChecklistItem(item.id)}
                  className="text-muted-foreground hover:text-destructive"
                  aria-label={`Remove ${item.label}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : mode === "create" ? (
            "Create Event"
          ) : (
            "Save Changes"
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={submitting}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
