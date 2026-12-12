import Link from "next/link";
import { redirect } from "next/navigation";
import { Database } from "lucide-react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAuthContext } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuthContext();

  if (!auth.configured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <Card className="max-w-lg">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Database className="h-5 w-5" />
            </div>
            <CardTitle>Connect Supabase to Enter Workspace</CardTitle>
            <CardDescription>
              Authenticated workspace routes require Supabase Auth &amp;
              PostgreSQL credentials in <code>.env.local</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Link href="/setup" className={buttonVariants()}>
              Open Setup Guide
            </Link>
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              Back to Home
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!auth.user) {
    redirect("/login");
  }

  const supabase = await createServerSupabaseClient();
  let unreadNotifications = 0;

  if (supabase) {
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", auth.user.id)
      .eq("is_read", false);
    unreadNotifications = count ?? 0;
  }

  const clubs = auth.memberships.map((m) => ({
    id: m.club.id,
    name: m.club.name,
    role: m.role,
    termLabel: m.club.term_label,
  }));

  const activeClub = auth.activeMembership
    ? {
        id: auth.activeMembership.club.id,
        name: auth.activeMembership.club.name,
        role: auth.activeMembership.role,
        termLabel: auth.activeMembership.club.term_label,
      }
    : null;

  const userName =
    auth.profile?.full_name ||
    auth.user.email?.split("@")[0] ||
    "Club Member";

  return (
    <WorkspaceShell
      userName={userName}
      userEmail={auth.user.email ?? ""}
      activeClub={activeClub}
      clubs={clubs}
      unreadNotifications={unreadNotifications}
    >
      {children}
    </WorkspaceShell>
  );
}
