"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserMinus, UserPlus } from "lucide-react";
import {
  addMemberToTeamAction,
  removeMemberFromTeamAction,
} from "@/actions/teams";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import type { ClubMemberOption } from "@/lib/queries/club-data";

export function TeamRosterPanel({
  teamId,
  assignedMembers,
  availableMembers,
  canManage,
}: {
  teamId: string;
  assignedMembers: ClubMemberOption[];
  availableMembers: ClubMemberOption[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setBusy(true);
    await addMemberToTeamAction(teamId, selectedId);
    setBusy(false);
    setSelectedId("");
    router.refresh();
  }

  async function handleRemove(memberId: string) {
    setBusy(true);
    await removeMemberFromTeamAction(teamId, memberId);
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {canManage && availableMembers.length > 0 ? (
        <form onSubmit={handleAdd} className="flex flex-wrap gap-2">
          <Select
            aria-label="Select member to add to team"
            className="max-w-xs"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            <option value="">Add club member to team...</option>
            {availableMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} ({m.role})
              </option>
            ))}
          </Select>
          <Button type="submit" size="sm" disabled={busy || !selectedId}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Add
          </Button>
        </form>
      ) : null}

      {assignedMembers.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No members assigned to this team yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {assignedMembers.map((m) => (
            <li
              key={m.id}
              className="flex items-center justify-between rounded-lg border border-border p-3 text-sm"
            >
              <div className="flex items-center gap-3">
                <Avatar name={m.fullName} size="sm" />
                <div>
                  <p className="font-medium text-foreground">{m.fullName}</p>
                  <p className="text-xs text-muted-foreground">{m.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge value={m.role} />
                {canManage ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={busy}
                    onClick={() => handleRemove(m.id)}
                    title="Remove from team"
                    aria-label={`Remove ${m.fullName}`}
                  >
                    <UserMinus className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
