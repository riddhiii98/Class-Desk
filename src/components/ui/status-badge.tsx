import { Badge, type BadgeProps } from "@/components/ui/badge";

const STATUS_STYLE_MAP: Record<
  string,
  { label: string; variant: NonNullable<BadgeProps["variant"]> }
> = {
  // Club Roles
  admin: { label: "Admin", variant: "secondary" },
  secretary: { label: "Secretary", variant: "default" },
  team_lead: { label: "Team Lead", variant: "warning" },
  member: { label: "Member", variant: "muted" },

  // Event Statuses
  planning: { label: "Planning", variant: "muted" },
  active: { label: "Active", variant: "default" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "destructive" },

  // Task Statuses
  pending: { label: "Pending", variant: "muted" },
  in_progress: { label: "In Progress", variant: "default" },
  blocked: { label: "Blocked", variant: "destructive" },

  // Priorities & Urgencies
  low: { label: "Low", variant: "muted" },
  medium: { label: "Medium", variant: "default" },
  high: { label: "High", variant: "warning" },
  urgent: { label: "Urgent", variant: "destructive" },
  critical: { label: "Critical", variant: "destructive" },

  // Blocker Statuses
  open: { label: "Open", variant: "destructive" },
  under_review: { label: "Under Review", variant: "warning" },
  resolved: { label: "Resolved", variant: "success" },

  // Event Health
  on_track: { label: "On Track", variant: "success" },
  needs_attention: { label: "Needs Attention", variant: "warning" },
  at_risk: { label: "At Risk", variant: "destructive" },
};

export function StatusBadge({ value }: { value: string }) {
  const entry = STATUS_STYLE_MAP[value] ?? {
    label: value.replace(/_/g, " "),
    variant: "outline" as const,
  };
  return <Badge variant={entry.variant}>{entry.label}</Badge>;
}
