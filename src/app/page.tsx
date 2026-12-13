import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Globe,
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
      "Escalate bottlenecks early so Admins and Team Leaders can assign resolution owners before deadlines slip.",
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
      "Deterministic event health scoring plus an approval-gated CLUB DESK AI assistant for planning and digests.",
  },
];

const SHOWCASE_CARDS = [
  {
    image: "/images/feature-events.svg",
    alt: "ClubDesk.com Event Planning & Checklists",
    badge: "Event Timelines",
    title: "Structured Event Checklists",
    description:
      "Monitor preparation progress, assigned teams, and event health scores at a glance.",
  },
  {
    image: "/images/feature-blockers.svg",
    alt: "ClubDesk.com Blocker Radar",
    badge: "Blocker Radar",
    title: "Zero Silent Bottlenecks",
    description:
      "Surface critical approvals and vendor delays prominently until resolved.",
  },
  {
    image: "/images/feature-ai.svg",
    alt: "ClubDesk.com AI Assistant",
    badge: "CLUB DESK AI",
    title: "Smart Event & Digest Planning",
    description:
      "Generate checklists, break down responsibilities, and review weekly summaries.",
  },
];

const ROLES = [
  {
    role: "Team Leader",
    badge: "Full Control + Create Clubs",
    points: [
      "Add new club workspaces to ClubDesk.com",
      "Create and manage all events, tasks, teams & blockers",
      "Approve AI plans, generate reports & manage members",
    ],
  },
  {
    role: "Admin",
    badge: "Full Club Operations",
    points: [
      "Edit club settings, member roles, events & tasks",
      "Resolve blockers, publish announcements & run AI",
      "Generate and export event progress reports",
    ],
  },
  {
    role: "Secretary",
    badge: "Read-Only Observer",
    points: [
      "View all club events, checklists, and progress health",
      "Inspect task deadlines, team rosters, and reports",
      "Stay informed without modifying official records",
    ],
  },
  {
    role: "Member",
    badge: "Read-Only Access",
    points: [
      "View assigned tasks, owners, and upcoming deadlines",
      "Check event venues, calendar schedules & announcements",
      "Follow workspace progress out of scattered group chats",
    ],
  },
];

export default async function LandingPage() {
  const auth = await getAuthContext();

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader isAuthenticated={Boolean(auth.user)} />

      <main>
        {/* Hero Section with Rich Cobalt/Indigo/Teal Accent */}
        <section className="relative overflow-hidden border-b border-border bg-gradient-to-br from-primary/8 via-background to-secondary/10 pb-16 pt-12 lg:pt-18">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <Badge variant="default" className="mb-4 px-3 py-1">
                  <Globe className="h-3.5 w-3.5" />
                  ClubDesk.com · Every Club. Everything Organized.
                </Badge>
                <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
                  Keep club events, owners, and blockers out of scattered group
                  chats.
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  ClubDesk.com gives college club team leaders, admins, and
                  members one structured workspace for event timelines, assigned
                  tasks, blocker resolution, and automated progress summaries.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  {auth.user ? (
                    <Link
                      href="/dashboard"
                      className={buttonVariants({ size: "lg" })}
                    >
                      Open Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <>
                      <Link
                        href="/login"
                        className={buttonVariants({ size: "lg" })}
                      >
                        Sign In to Workspace
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                      <Link
                        href="/register"
                        className={buttonVariants({
                          variant: "outline",
                          size: "lg",
                        })}
                      >
                        Create Account
                      </Link>
                    </>
                  )}
                  <Link
                    href="/setup"
                    className={buttonVariants({ variant: "ghost", size: "lg" })}
                  >
                    <Layers className="h-4 w-4" />
                    Cloud Setup
                  </Link>
                </div>
              </div>

              {/* Hero Visual Illustration */}
              <div className="lg:col-span-6">
                <div className="overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-lg">
                  <Image
                    src="/images/hero-workspace.svg"
                    alt="ClubDesk.com Shared Club Workspace Dashboard Preview"
                    width={640}
                    height={440}
                    unoptimized
                    priority
                    className="h-auto w-full rounded-xl"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Visual Showcase Strip */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            {SHOWCASE_CARDS.map((item) => (
              <Card key={item.title} className="overflow-hidden">
                <div className="border-b border-border bg-muted/30 p-3">
                  <Image
                    src={item.image}
                    alt={item.alt}
                    width={400}
                    height={220}
                    unoptimized
                    className="h-40 w-full rounded-lg object-cover"
                  />
                </div>
                <CardHeader className="pb-2">
                  <Badge variant="secondary" className="w-fit">
                    {item.badge}
                  </Badge>
                  <CardTitle className="mt-2">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Modules Grid */}
        <section
          id="features"
          className="border-t border-border bg-card/60 py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Built for how student clubs actually run
              </h2>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                Every deadline, owner, and escalation lives in one shared source
                of truth—not buried 400 messages deep in a chat thread.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <Card key={mod.title} className="transition-shadow hover:shadow-md">
                    <CardHeader>
                      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary/15 to-secondary/15 text-primary">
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
                  Strict Role-Based Access Control
                </h2>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  Only Team Leaders and Admins can modify club features, and only
                  Team Leaders can add new clubs to ClubDesk.com.
                </p>
              </div>
              <Badge variant="default" className="px-3 py-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                Server Guards + RLS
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
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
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
            ClubDesk.com — One Platform. Every Club. Everything Organized.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/setup" className="hover:text-foreground">
              Cloud Setup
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
