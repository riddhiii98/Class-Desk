import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { PublicHeader } from "@/components/layout/public-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-background">
      <PublicHeader isAuthenticated={false} />
      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-14">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Choose a new password</CardTitle>
            <CardDescription>
              Set a strong password for your Club Desk account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResetPasswordForm />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
