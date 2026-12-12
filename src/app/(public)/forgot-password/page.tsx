import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";
import { PublicHeader } from "@/components/layout/public-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen bg-background">
      <PublicHeader isAuthenticated={false} />
      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-14">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Reset your password</CardTitle>
            <CardDescription>
              Enter your account email and we&apos;ll send a recovery link.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ForgotPasswordForm />
            <p className="text-center text-xs text-muted-foreground">
              Remembered your password?{" "}
              <Link
                href="/login"
                className="font-semibold text-primary hover:underline"
              >
                Back to sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
