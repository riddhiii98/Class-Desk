import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="max-w-md text-center">
        <CardHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <FileQuestion className="h-6 w-6" />
          </div>
          <CardTitle>Page Not Found</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            The page or club record you requested does not exist or you do not
            have access to it.
          </p>
          <div className="flex justify-center gap-2">
            <Link href="/dashboard" className={buttonVariants()}>
              Dashboard
            </Link>
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              Home
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
