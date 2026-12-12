import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Database,
  Layers,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { PublicHeader } from "@/components/layout/public-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/session";

const MODULES = [
  {
    icon: CalendarDays,
    title: "Event Coordination",
    description:
      "Track venues, dates, organizers, preparation checklists, assigned teams, and real-time event health in one place.",
  },
  {
    icon: CheckSquare,
    title: "Task Ownership & Kanban",
    description:
      "Replace vague chat promises with explicit owners, priorities, start/due dates, comments, and status boards.",
  },
  {
    icon: AlertTriangle,
    title: "Blocker Radar",
    description:
      "Let members escalate bottlenecks early so secretaries and team leads can assign resolution owners before deadlines slip.",
  },
  {
    icon: Users,
    title: "Teams & Workload",
    description:
      "Organize Logistics, Design, Sponsorship, and Tech leads with transparent member directories and workload visibility.",
  },
  {
    icon: Megaphone,
    title: "Announcements & Activity",
    description:
      "Keep official club updates pinned and searchable alongside an automatic audit feed of event and task milestones.",
  },
  {
    icon: Sparkles,
    title: "Health Summaries & AI",
    description:
      "Deterministic event health scoring plus an optional approval-gated CLUB DESK AI assistant for planning and digests.",
  },
];

const ROLES = [
  {
    role: "Admin",
    badge: "Full Workspace Control",
    points: [
      "Manage club settings and member roles",
      "Create and oversee all events, teams, and reports",
      "Enforce workspace permissions across every module",
    ],
  },
  {
    role: "Secretary",
    badge: "Operations & Events",
    points: [
      "Create and schedule club events with checklists",
      "Assign responsibilities and publish announcements",
      "Monitor event health and generate progress summaries",
    ],
  },
  {
    role: "Team Lead",
    badge: "Execution & Blockers",
    points: [
      "Manage assigned teams and delegate tasks",
      "Track approaching and overdue deadlines",
      "Review and resolve team blockers quickly",
    ],
  },
  {
    role: "Member",
    badge: "Contributors",
    points: [
      "View assigned tasks and upcoming deadlines",
      "Update task progress and collaborate via comments",
      "Report blockers early and receive notifications",
    ],
  },
];

export default async function LandingPage() {
  const auth = await getAuthContext();

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader isAuthenticated={Boolean(auth.user)} />

      {!auth.configured ? (
        <div className="border-b border-warning/30 bg-warning/10 px-4 py-2.5 text-center text-xs font-medium text-foreground">
          Database setup pending.{" "}
          <Link
            href="/setup"
            className="font-semibold text-primary underline underline-offset-4"
          >
            Open Setup Guide
          </Link>
        </div>
      ) : (
        <div className="border-b border-success/30 bg-success/10 px-4 py-2.5 text-center text-xs font-medium text-foreground">
          Database Connected —{" "}
          {process.env.NEXT_PUBLIC_SUPABASE_URL
            ? "Supabase PostgreSQL active."
            : "Local SQLite database active (pre-seeded Nova Makers Club ready to edit & test)."}{" "}
          <Link
            href={auth.user ? "/dashboard" : "/login"}
            className="font-semibold text-primary underline underline-offset-4"
          >
            {auth.user ? "Open Dashboard" : "Sign In / Register"}
          </Link>
        </div>
      )}

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Badge variant="secondary" className="mb-4 px-3 py-1">
                <Layers className="h-3.5 w-3.5" />
                One Platform. Every Club. Everything Organized.
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
                Keep club events, owners, and blockers out of scattered group chats.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Club Desk gives college club secretaries, team leads, and members a
                structured workspace for event timelines, assigned tasks, blocker
                resolution, and clear progress summaries.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {auth.user ? (
                  <Link
                    href="/dashboard"
                    className={buttonVariants({ size: "lg" })}
                  >
                    Go to Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/register"
                      className={buttonVariants({ size: "lg" })}
                    >
                      Create Club Workspace
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/login"
                      className={buttonVariants({ variant: "outline", size: "lg" })}
                    >
                      Sign In
                    </Link>
                  </>
                )}
                <Link
                  href="/setup"
                  className={buttonVariants({ variant: "ghost", size: "lg" })}
                >
                  <Database className="h-4 w-4" />
                  Supabase Setup
                </Link>
              </div>
            </div>

            {/* Illustrative Preview Card */}
            <div className="lg:col-span-5">
              <Card className="overflow-hidden border-border shadow-md">
                <CardHeader className="border-b border-border bg-muted/40 pb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Illustrative Workspace Preview
                      </p>
                      <CardTitle className="mt-1 text-base">
                        Annual Tech Summit · Prep Health
                      </CardTitle>
                    </div>
                    <Badge variant="success">On Track</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 pt-5">
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-lg border border-border bg-background p-3">
                      <p className="text-xl font-bold text-foreground">18</p>
                      <p className="text-[11px] text-muted-foreground">Tasks</p>
                    </div>
                    <div className="rounded-lg border border-border bg-background p-3">
                      <p className="text-xl font-bold text-success">14</p>
                      <p className="text-[11px] text-muted-foreground">Completed</p>
                    </div>
                    <div className="rounded-lg border border-border bg-background p-3">
                      <p className="text-xl font-bold text-destructive">1</p>
                      <p className="text-[11px] text-muted-foreground">Blocker</p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-lg border border-border p-3 text-xs">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-success" />
                        <span className="font-medium text-foreground">
                          Auditorium AV &amp; Mic Check
                        </span>
                      </div>
                      <Badge variant="muted">Logistics Lead</Badge>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
                      <div className="flex items-center gap-2.5">
                        <AlertTriangle className="h-4 w-4 text-destructive" />
                        <span className="font-medium text-foreground">
                          Waiting on Dean Office Approval
                        </span>
                      </div>
                      <Badge variant="destructive">Critical</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Modules Grid */}
        <section
          id="features"
          className="border-t border-border bg-card/50 py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Built for how student clubs actually run
              </h2>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                Every deadline, owner, and escalation lives in one shared source of
                truth—not buried 400 messages deep in a chat thread.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <Card key={mod.title} className="transition-shadow hover:shadow-sm">
                    <CardHeader>
                      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle>{mod.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {mod.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Roles Grid */}
        <section id="roles" className="border-t border-border py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  Server-Enforced Role-Based Access
                </h2>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  Backed by PostgreSQL Row Level Security so members never see another
                  club&apos;s data or escalate their own permissions.
                </p>
              </div>
              <Badge variant="default" className="px-3 py-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                RLS + Server Guards
              </Badge>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {ROLES.map((item) => (
                <Card key={item.role}>
                  <CardHeader>
                    <Badge variant="outline" className="w-fit">
                      {item.badge}
                    </Badge>
                    <CardTitle className="mt-2">{item.role}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
                      {item.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-muted-foreground sm:px-6">
          <p>
            Club Desk (Sync Sphere PS-01) — One Platform. Every Club. Everything
            Organized.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/setup" className="hover:text-foreground">
              Setup Guide
            </Link>
            <Link href="/login" className="hover:text-foreground">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-foreground">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
