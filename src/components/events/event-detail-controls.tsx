"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckSquare, Loader2, Square, Trash2 } from "lucide-react";
import {
  deleteEventAction,
  toggleEventChecklistItemAction,
} from "@/actions/events";
import { Button } from "@/components/ui/button";

interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export function EventChecklist({
  eventId,
  initialItems,
  canEdit,
}: {
  eventId: string;
  initialItems: ChecklistItem[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [saving, setSaving] = React.useState(false);

  async function toggle(id: string) {
    if (!canEdit || saving) return;
    const next = items.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item
    );
    setItems(next);
    setSaving(true);
    await toggleEventChecklistItemAction(eventId, next);
    setSaving(false);
    router.refresh();
  }

  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No preparation checklist items added for this event yet.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            disabled={!canEdit || saving}
            onClick={() => toggle(item.id)}
            className="flex w-full items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted/50 disabled:cursor-default"
          >
            {item.done ? (
              <CheckSquare className="h-4 w-4 shrink-0 text-success" />
            ) : (
              <Square className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
            <span
              className={
                item.done
                  ? "line-through text-muted-foreground"
                  : "text-foreground"
              }
            >
              {item.label}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function DeleteEventButton({
  eventId,
  eventTitle,
}: {
  eventId: string;
  eventTitle: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  async function handleDelete() {
    setDeleting(true);
    const res = await deleteEventAction(eventId);
    setDeleting(false);
    if (res.ok) {
      router.push("/events");
      router.refresh();
    }
  }

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="text-destructive hover:bg-destructive/10"
        onClick={() => setConfirming(true)}
      >
        <Trash2 className="h-4 w-4" />
        Delete
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs">
      <span className="font-medium text-destructive">
        Delete &quot;{eventTitle}&quot;?
      </span>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        disabled={deleting}
        onClick={handleDelete}
      >
        {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Confirm"}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={deleting}
        onClick={() => setConfirming(false)}
      >
        Cancel
      </Button>
    </div>
  );
}
