"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, Plus, Users } from "lucide-react";
import { createTeamAction } from "@/actions/teams";
import { Avatar } from "@/components/ui/avatar";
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
import type { ClubMemberOption } from "@/lib/queries/club-data";

export interface TeamCardView {
  id: string;
  name: string;
  description: string | null;
  color: string;
  leadName: string;
  memberCount: number;
  openTasksCount: number;
}

export interface MemberWorkloadView {
  memberId: string;
  fullName: string;
  role: string;
  title: string | null;
  openTasks: number;
  overdueTasks: number;
  completedTasks: number;
  openBlockers: number;
}

const TEAM_COLORS = [
  "#2563EB",
  "#4F46E5",
  "#0891B2",
  "#16A34A",
  "#D97706",
  "#DC2626",
];

export function TeamsWorkspace({
  teams,
  members,
  workloads,
  canManageTeams,
}: {
  teams: TeamCardView[];
  members: ClubMemberOption[];
  workloads: MemberWorkloadView[];
  canManageTeams: boolean;
}) {
  const router = useRouter();
  const [showCreate, setShowCreate] = React.useState(false);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [leadMemberId, setLeadMemberId] = React.useState("");
  const [color, setColor] = React.useState(TEAM_COLORS[0] ?? "#2563EB");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const res = await createTeamAction({
      name,
      description,
      leadMemberId,
      color,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setName("");
    setDescription("");
    setLeadMemberId("");
    setShowCreate(false);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {canManageTeams ? (
        <div className="flex justify-end">
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showCreate ? "Close Form" : "Create Team"}
          </Button>
        </div>
      ) : null}

      {showCreate && canManageTeams ? (
        <Card>
          <CardHeader>
            <CardTitle>Create Functional Team</CardTitle>
            <CardDescription>
              Group club members into teams like Logistics, Tech, Design, or
              Sponsorships.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              {error ? (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="team-name">Team Name</Label>
                  <Input
                    id="team-name"
                    required
                    placeholder="e.g., Logistics & Venue"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="team-lead">Team Lead</Label>
                  <Select
                    id="team-lead"
                    value={leadMemberId}
                    onChange={(e) => setLeadMemberId(e.target.value)}
                  >
                    <option value="">Assign later</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="team-desc">Responsibilities</Label>
                <Textarea
                  id="team-desc"
                  placeholder="Describe what this team owns during club events..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Team Badge Color</Label>
                <div className="flex flex-wrap gap-2">
                  {TEAM_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      aria-label={`Color ${hex}`}
                      className={
                        color === hex
                          ? "h-7 w-7 rounded-full ring-2 ring-foreground ring-offset-2"
                          : "h-7 w-7 rounded-full opacity-80 hover:opacity-100"
                      }
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <Button type="submit" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Team"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {teams.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No teams created yet"
          description="Create teams to organize members by specialty and assign teams directly to upcoming events."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((t) => (
            <Card key={t.id} className="transition-shadow hover:shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: t.color }}
                    />
                    <CardTitle className="text-base">
                      <Link href={`/teams/${t.id}`} className="hover:text-primary">
                        {t.name}
                      </Link>
                    </CardTitle>
                  </div>
                  <Badge variant="muted">{t.memberCount} members</Badge>
                </div>
                {t.description ? (
                  <CardDescription className="line-clamp-2 pt-1">
                    {t.description}
                  </CardDescription>
                ) : null}
              </CardHeader>
              <CardContent className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Lead: <strong className="text-foreground">{t.leadName}</strong>
                </span>
                <Link
                  href={`/teams/${t.id}`}
                  className="font-semibold text-primary hover:underline"
                >
                  {t.openTasksCount} open tasks →
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Member Workload Overview */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Member Workload &amp; Task Ownership</CardTitle>
            <CardDescription>
              Spot overloaded teammates and keep task ownership transparent.
            </CardDescription>
          </div>
          <Link
            href="/members"
            className="text-xs font-medium text-primary hover:underline"
          >
            Manage Directory
          </Link>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Open Tasks</th>
                  <th className="px-4 py-3">Overdue</th>
                  <th className="px-4 py-3">Completed</th>
                  <th className="px-4 py-3">Open Blockers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {workloads.map((w) => (
                  <tr key={w.memberId}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={w.fullName} size="sm" />
                        <div>
                          <p className="font-medium text-foreground">{w.fullName}</p>
                          {w.title ? (
                            <p className="text-xs text-muted-foreground">{w.title}</p>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={w.role} />
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {w.openTasks}
                    </td>
                    <td className="px-4 py-3">
                      {w.overdueTasks > 0 ? (
                        <Badge variant="destructive">{w.overdueTasks}</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-success font-semibold">
                      {w.completedTasks}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {w.openBlockers}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
