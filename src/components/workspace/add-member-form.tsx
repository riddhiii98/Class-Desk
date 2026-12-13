"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, UserPlus } from "lucide-react";
import { addClubMemberByEmailAction } from "@/actions/teams";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { CLUB_ROLES, ROLE_LABELS, type ClubRole } from "@/lib/constants/roles";

export function AddMemberForm({ currentUserRole }: { currentUserRole: ClubRole }) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<ClubRole>("member");
  const [title, setTitle] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const allowedRoles =
    currentUserRole === "admin" || currentUserRole === "team_lead"
      ? CLUB_ROLES
      : ([] as const);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    const res = await addClubMemberByEmailAction({ email, role, title });
    setSaving(false);
    setFeedback({ type: res.ok ? "success" : "error", message: res.message });
    if (res.ok) {
      setEmail("");
      setTitle("");
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="invite-email">Registered Member Email</Label>
          <Input
            id="invite-email"
            type="email"
            required
            placeholder="member@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-role">Role</Label>
          <Select
            id="invite-role"
            value={role}
            onChange={(e) => setRole(e.target.value as ClubRole)}
          >
            {allowedRoles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invite-title">Title (optional)</Label>
          <Input
            id="invite-title"
            placeholder="Event Coordinator"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
      </div>

      <Button type="submit" size="sm" disabled={saving}>
        {saving ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Adding...
          </>
        ) : (
          <>
            <UserPlus className="h-4 w-4" />
            Add to Club
          </>
        )}
      </Button>
    </form>
  );
}
