"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Layers, Loader2 } from "lucide-react";
import { instantiateEventFromTemplateAction } from "@/actions/reports";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export function TemplateQuickStart({
  templates,
}: {
  templates: { id: string; name: string; category: string }[];
}) {
  const router = useRouter();
  const [templateId, setTemplateId] = React.useState("");
  const [startsAt, setStartsAt] = React.useState("");
  const [venue, setVenue] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (templates.length === 0) return null;

  async function handleLaunch(e: React.FormEvent) {
    e.preventDefault();
    if (!templateId || !startsAt) return;
    setError(null);
    setBusy(true);
    const res = await instantiateEventFromTemplateAction({
      templateId,
      startsAt,
      venue,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    if (res.eventId) {
      router.push(`/events/${res.eventId}`);
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleLaunch} className="space-y-3">
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label className="text-xs">Template</Label>
          <Select
            className="h-9 text-xs"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
          >
            <option value="">Choose template...</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.category})
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Start Date &amp; Time</Label>
          <Input
            type="datetime-local"
            className="h-9 text-xs"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Venue (optional)</Label>
          <Input
            className="h-9 text-xs"
            placeholder="Seminar Hall"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
          />
        </div>
      </div>
      <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={busy || !templateId || !startsAt}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Layers className="h-3.5 w-3.5" />
        )}
        Create from Template
      </Button>
    </form>
  );
}
