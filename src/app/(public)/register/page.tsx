import Link from "next/link";
import { RegisterForm } from "@/components/auth/auth-forms";
import { PublicHeader } from "@/components/layout/public-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getEnvironmentStatus } from "@/lib/env";

export default function RegisterPage() {
  const env = getEnvironmentStatus();

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader isAuthenticated={false} />
      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Create your Club Desk account</CardTitle>
            <CardDescription>
              Set up your profile and launch a shared workspace for your club.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!env.supabaseConfigured ? (
              <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-foreground">
                Connect Supabase in <code>.env.local</code> before creating live
                accounts.{" "}
                <Link
                  href="/setup"
                  className="font-semibold text-primary underline"
                >
                  Open Setup Guide
                </Link>
              </div>
            ) : null}

            <RegisterForm />

            <p className="text-center text-xs text-muted-foreground">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-primary hover:underline"
              >
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
