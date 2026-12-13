"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { updateProfileAction } from "@/actions/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { profileSchema } from "@/lib/validation/auth";
import type { z } from "zod";

type FormValues = z.input<typeof profileSchema>;

interface ProfileFormProps {
  canEdit: boolean;
  initial: {
    fullName: string;
    email: string;
    department: string;
    graduationYear: string;
    phone: string;
    bio: string;
  };
}

export function ProfileForm({ canEdit, initial }: ProfileFormProps) {
  const router = useRouter();
  const [feedback, setFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: initial.fullName,
      department: initial.department,
      graduationYear: initial.graduationYear,
      phone: initial.phone,
      bio: initial.bio,
    },
  });

  async function onSubmit(values: FormValues) {
    setFeedback(null);
    const res = await updateProfileAction(values);
    setFeedback({
      type: res.ok ? "success" : "error",
      message: res.message,
    });
    if (res.ok) router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {!canEdit ? (
        <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
          Read-only mode: only Club Admins or Team Leaders can save changes.
        </div>
      ) : null}
      {feedback ? (
        <div
          role="alert"
          className={
            feedback.type === "error"
              ? "flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              : "flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 p-3 text-xs text-success"
          }
        >
          {feedback.type === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="prof-name">Full Name</Label>
          <Input id="prof-name" {...form.register("fullName")} />
          {form.formState.errors.fullName ? (
            <p className="text-xs text-destructive">
              {form.formState.errors.fullName.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prof-email">Account Email</Label>
          <Input id="prof-email" value={initial.email} disabled />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="prof-dept">Department</Label>
          <Input
            id="prof-dept"
            placeholder="Computer Science"
            {...form.register("department")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="prof-year">Graduation Year</Label>
          <Input
            id="prof-year"
            placeholder="2027"
            {...form.register("graduationYear")}
          />
          {form.formState.errors.graduationYear ? (
            <p className="text-xs text-destructive">
              {form.formState.errors.graduationYear.message}
            </p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="prof-phone">Phone (optional)</Label>
          <Input
            id="prof-phone"
            placeholder="+91 98..."
            {...form.register("phone")}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="prof-bio">Bio &amp; Responsibilities</Label>
        <Textarea
          id="prof-bio"
          placeholder="Tell club teammates what you coordinate..."
          {...form.register("bio")}
        />
      </div>

      {canEdit ? (
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Profile"
          )}
        </Button>
      ) : null}
    </form>
  );
}
