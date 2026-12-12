"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { updateMemberRoleAction } from "@/actions/club";
import { Avatar } from "@/components/ui/avatar";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { CLUB_ROLES, ROLE_LABELS, type ClubRole } from "@/lib/constants/roles";

export interface MemberDirectoryRow {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  department: string | null;
  role: ClubRole;
  title: string | null;
}

export function MembersTable({
  members,
  canManageRoles,
}: {
  members: MemberDirectoryRow[];
  canManageRoles: boolean;
}) {
  const router = useRouter();
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  async function handleRoleChange(member: MemberDirectoryRow, nextRole: ClubRole) {
    setUpdatingId(member.id);
    setFeedback(null);
    const res = await updateMemberRoleAction({
      memberId: member.id,
      role: nextRole,
      title: member.title ?? "",
    });
    setUpdatingId(null);
    setFeedback({
      type: res.ok ? "success" : "error",
      message: res.message,
    });
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-4">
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

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {members.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={m.fullName} size="sm" />
                    <div>
                      <p className="font-medium text-foreground">{m.fullName}</p>
                      <p className="text-xs text-muted-foreground">{m.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {m.department || "—"}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {m.title || "—"}
                </td>
                <td className="px-4 py-3">
                  {canManageRoles ? (
                    <Select
                      aria-label={`Role for ${m.fullName}`}
                      className="h-8 w-36 text-xs"
                      value={m.role}
                      disabled={updatingId === m.id}
                      onChange={(e) =>
                        handleRoleChange(m, e.target.value as ClubRole)
                      }
                    >
                      {CLUB_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <StatusBadge value={m.role} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
