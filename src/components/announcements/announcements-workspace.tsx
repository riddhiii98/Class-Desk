"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  Activity,
  AlertCircle,
  Loader2,
  Megaphone,
  Pin,
  PinOff,
  Plus,
  Trash2,
} from "lucide-react";
import {
  createAnnouncementAction,
  deleteAnnouncementAction,
  togglePinAnnouncementAction,
} from "@/actions/announcements";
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
import { Textarea } from "@/components/ui/textarea";
import type { AnnouncementPriority } from "@/lib/supabase/types";
import { ANNOUNCEMENT_PRIORITIES } from "@/lib/validation/productivity";

export interface AnnouncementItemView {
  id: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  pinned: boolean;
  authorName: string;
  eventTitle: string | null;
  createdAt: string;
}

export interface ActivityFeedItem {
  id: string;
  actorName: string;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
}

export function AnnouncementsWorkspace({
  announcements,
  activities,
  events,
  canPublish,
}: {
  announcements: AnnouncementItemView[];
  activities: ActivityFeedItem[];
  events: { id: string; title: string }[];
  canPublish: boolean;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [priority, setPriority] = React.useState<AnnouncementPriority>("normal");
  const [eventId, setEventId] = React.useState("");
  const [pinned, setPinned] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [feedFilter, setFeedFilter] = React.useState("all");

  const filteredActivities = React.useMemo(() => {
    if (feedFilter === "all") return activities;
    return activities.filter((a) => a.entityType === feedFilter);
  }, [activities, feedFilter]);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const res = await createAnnouncementAction({
      title,
      body,
      priority,
      eventId,
      pinned,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setTitle("");
    setBody("");
    setEventId("");
    setPinned(false);
    setShowForm(false);
    router.refresh();
  }

  async function handlePin(id: string, nextPinned: boolean) {
    await togglePinAnnouncementAction(id, nextPinned);
    router.refresh();
  }

  async function handleDelete(id: string) {
    await deleteAnnouncementAction(id);
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Official Announcements */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            Club Announcements
          </h2>
          {canPublish ? (
            <Button size="sm" onClick={() => setShowForm((v) => !v)}>
              <Plus className="h-4 w-4" />
              {showForm ? "Close" : "Publish Announcement"}
            </Button>
          ) : null}
        </div>

        {showForm && canPublish ? (
          <Card>
            <CardHeader>
              <CardTitle>New Announcement</CardTitle>
              <CardDescription>
                Notifies all active club members in-app and logs to the feed.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePublish} className="space-y-4">
                {error ? (
                  <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ann-title">Title</Label>
                    <Input
                      id="ann-title"
                      required
                      placeholder="e.g., Rehearsal & Venue Setup Timing"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ann-priority">Priority</Label>
                    <Select
                      id="ann-priority"
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as AnnouncementPriority)
                      }
                    >
                      {ANNOUNCEMENT_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p.charAt(0).toUpperCase() + p.slice(1)}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ann-body">Message</Label>
                  <Textarea
                    id="ann-body"
                    required
                    placeholder="Share clear times, expectations, and next steps..."
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Select
                    aria-label="Related event"
                    className="w-56"
                    value={eventId}
                    onChange={(e) => setEventId(e.target.value)}
                  >
                    <option value="">General Club Update</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </Select>

                  <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={pinned}
                      onChange={(e) => setPinned(e.target.checked)}
                    />
                    Pin to top
                  </label>
                </div>

                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Publishing...
                    </>
                  ) : (
                    "Publish"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : null}

        {announcements.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="No announcements yet"
            description="Important club decisions, schedule updates, and room changes live here instead of getting lost in chat."
          />
        ) : (
          <div className="space-y-3">
            {announcements.map((a) => (
              <Card
                key={a.id}
                className={a.pinned ? "border-primary/40 bg-primary/5" : undefined}
              >
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {a.pinned ? (
                          <Badge variant="default">
                            <Pin className="h-3 w-3" />
                            Pinned
                          </Badge>
                        ) : null}
                        <Badge
                          variant={
                            a.priority === "urgent"
                              ? "destructive"
                              : a.priority === "important"
                                ? "warning"
                                : "muted"
                          }
                        >
                          {a.priority}
                        </Badge>
                        {a.eventTitle ? (
                          <Badge variant="outline">{a.eventTitle}</Badge>
                        ) : null}
                      </div>
                      <CardTitle className="mt-2 text-base">{a.title}</CardTitle>
                      <CardDescription>
                        By {a.authorName} ·{" "}
                        {formatDistanceToNow(new Date(a.createdAt), {
                          addSuffix: true,
                        })}
                      </CardDescription>
                    </div>

                    {canPublish ? (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title={a.pinned ? "Unpin" : "Pin"}
                          onClick={() => handlePin(a.id, !a.pinned)}
                        >
                          {a.pinned ? (
                            <PinOff className="h-4 w-4 text-primary" />
                          ) : (
                            <Pin className="h-4 w-4 text-muted-foreground" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title="Delete"
                          onClick={() => handleDelete(a.id)}
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                    {a.body}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Right: Central Activity Feed */}
      <div className="lg:col-span-5">
        <Card>
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                Central Activity Feed
              </CardTitle>
              <Select
                aria-label="Filter activity feed"
                className="h-8 w-36 text-xs"
                value={feedFilter}
                onChange={(e) => setFeedFilter(e.target.value)}
              >
                <option value="all">All Updates</option>
                <option value="event">Events</option>
                <option value="task">Tasks</option>
                <option value="blocker">Blockers</option>
                <option value="announcement">Announcements</option>
                <option value="team">Teams</option>
              </Select>
            </div>
            <CardDescription>
              Real-time audit log across events, tasks, blockers, and club roles.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filteredActivities.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No matching activity records yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {filteredActivities.map((act) => (
                  <li
                    key={act.id}
                    className="border-b border-border pb-3 text-xs last:border-0 last:pb-0"
                  >
                    <p className="font-medium text-foreground">{act.summary}</p>
                    <div className="mt-1 flex items-center justify-between text-muted-foreground">
                      <span>{act.actorName}</span>
                      <span>
                        {formatDistanceToNow(new Date(act.createdAt), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
