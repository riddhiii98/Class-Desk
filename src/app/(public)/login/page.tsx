import Link from "next/link";
import { LoginForm } from "@/components/auth/auth-forms";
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
      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-14">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Sign in to Club Desk</CardTitle>
            <CardDescription>
              Access your club&apos;s events, tasks, and blocker board.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!env.supabaseConfigured ? (
              <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-foreground">
                Supabase keys are not configured in <code>.env.local</code> yet.{" "}
                <Link
                  href="/setup"
                  className="font-semibold text-primary underline"
                >
                  View setup steps
                </Link>
              </div>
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
