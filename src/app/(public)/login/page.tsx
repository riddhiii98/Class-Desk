import Image from "next/image";
import Link from "next/link";
import {
  LocalQuickLoginButtons,
  LoginForm,
} from "@/components/auth/auth-forms";
import { PublicHeader } from "@/components/layout/public-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getEnvironmentStatus } from "@/lib/env";
import { isSafeRelativeRedirect } from "@/lib/security/sanitize";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const env = getEnvironmentStatus();
  const nextPath = isSafeRelativeRedirect(params.next);

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader isAuthenticated={false} />
      <main className="mx-auto grid max-w-4xl items-center gap-8 px-4 py-12 md:grid-cols-12">
        <div className="hidden md:col-span-6 md:block">
          <div className="overflow-hidden rounded-2xl border border-border bg-card p-3 shadow-sm">
            <Image
              src="/images/hero-workspace.svg"
              alt="ClubDesk.com Workspace Preview"
              width={640}
              height={440}
              unoptimized
              className="h-auto w-full rounded-xl"
            />
          </div>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            ClubDesk.com — Coordinated club events, tasks &amp; blocker radar.
          </p>
        </div>

        <Card className="md:col-span-6">
          <CardHeader>
            <CardTitle className="text-xl">Sign in to ClubDesk.com</CardTitle>
            <CardDescription>
              Access your club&apos;s events, tasks, and blocker board.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!env.supabaseConfigured ? (
              <LocalQuickLoginButtons nextPath={nextPath} />
            ) : null}

            {params.error === "auth_callback_failed" ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                Verification link expired or invalid. Please sign in or request a
                new link.
              </div>
            ) : null}

            <LoginForm nextPath={nextPath} />

            <p className="text-center text-xs text-muted-foreground">
              New to Club Desk?{" "}
              <Link
                href="/register"
                className="font-semibold text-primary hover:underline"
              >
                Create an account
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
