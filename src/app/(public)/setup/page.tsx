import Link from "next/link";
import { CheckCircle2, Database, KeyRound, ShieldCheck } from "lucide-react";
import { PublicHeader } from "@/components/layout/public-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/session";
import { getEnvironmentStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const [env, auth] = await Promise.all([
    Promise.resolve(getEnvironmentStatus()),
    getAuthContext(),
  ]);

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader isAuthenticated={Boolean(auth.user)} />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge variant="secondary">Environment &amp; Database Guide</Badge>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
              Connect Your Supabase Project
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Club Desk uses Supabase PostgreSQL, Auth, Storage, and Row Level
              Security. Follow these three steps to activate live persistence.
            </p>
          </div>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Back to Home
          </Link>
        </div>

        {/* Live Env Status */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Database className="h-4 w-4 text-primary" />
                Supabase Client
              </CardTitle>
            </CardHeader>
            <CardContent>
              {env.supabaseConfigured ? (
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Supabase Connected
                </Badge>
              ) : (
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Local SQLite Active
                </Badge>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <ShieldCheck className="h-4 w-4 text-secondary" />
                Service Role Key
              </CardTitle>
            </CardHeader>
            <CardContent>
              {env.serviceRoleConfigured ? (
                <Badge variant="success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Configured
                </Badge>
              ) : (
                <Badge variant="muted">Optional (Server-Only)</Badge>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <KeyRound className="h-4 w-4 text-primary" />
                CLUB DESK AI
              </CardTitle>
            </CardHeader>
            <CardContent>
              {env.aiConfigured ? (
                <Badge variant="success">Enabled ({env.aiProvider})</Badge>
              ) : (
                <Badge variant="muted">Optional (Phase 6)</Badge>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Step by step instructions */}
        <Card>
          <CardHeader>
            <CardTitle>3-Step Free Setup</CardTitle>
            <CardDescription>
              Takes roughly 2 minutes using a free Supabase Cloud project (or local
              Supabase CLI with Docker).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 text-sm">
            <div className="rounded-lg border border-border bg-muted/40 p-4">
              <p className="font-semibold text-foreground">
                Step 1 — Create a Supabase Project
              </p>
              <p className="mt-1 text-muted-foreground">
                Create a free project at{" "}
                <span className="font-medium text-foreground">supabase.com</span>,
                then open <strong>Project Settings → API</strong> to copy your
                Project URL and <code>anon</code> public key.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/40 p-4">
              <p className="font-semibold text-foreground">
                Step 2 — Apply SQL Migrations (One-Paste Script)
              </p>
              <p className="mt-1 text-muted-foreground">
                In the Supabase SQL Editor, paste and run{" "}
                <code>supabase/ALL_IN_ONE_SETUP.sql</code> (or run the individual
                files in <code>supabase/migrations/</code> sequentially):
              </p>
              <ol className="mt-2 list-inside list-decimal space-y-1 font-mono text-xs text-foreground">
                <li>supabase/migrations/0001_initial_schema.sql</li>
                <li>supabase/migrations/0002_rls_policies.sql</li>
                <li>supabase/migrations/0003_storage.sql</li>
                <li>supabase/migrations/0004_phase4_helpers.sql</li>
              </ol>
              <p className="mt-2 text-xs text-muted-foreground">
                <code>ALL_IN_ONE_SETUP.sql</code> also includes optional starter
                global event templates from <code>supabase/seed.sql</code>.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/40 p-4">
              <p className="font-semibold text-foreground">
                Step 3 — Save <code>.env.local</code> &amp; Restart Server
              </p>
              <pre className="mt-2 overflow-x-auto rounded-md border border-border bg-card p-3 text-xs text-foreground">
{`NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY`}
              </pre>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
