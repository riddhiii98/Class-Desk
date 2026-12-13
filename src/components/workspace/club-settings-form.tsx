"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { updateClubSettingsAction } from "@/actions/club";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateClubSchema } from "@/lib/validation/auth";
import type { z } from "zod";

type FormValues = z.input<typeof updateClubSchema>;

interface ClubSettingsFormProps {
  canManage: boolean;
  initial: {
    name: string;
    tagline: string;
    description: string;
    institutionName: string;
    collegeName: string;
    termLabel: string;
  };
}

export function ClubSettingsForm({
  canManage,
  initial,
}: ClubSettingsFormProps) {
  const router = useRouter();
  const [feedback, setFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(updateClubSchema),
    defaultValues: initial,
  });

  async function onSubmit(values: FormValues) {
    setFeedback(null);
    const res = await updateClubSettingsAction(values);
    setFeedback({
      type: res.ok ? "success" : "error",
      message: res.message,
    });
    if (res.ok) router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {!canManage ? (
        <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
          Only Club Admins or Team Leaders can modify club workspace settings.
          You have read-only access.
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
          <Label htmlFor="cs-name">Club Name</Label>
          <Input id="cs-name" disabled={!canManage} {...form.register("name")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cs-term">Active Term</Label>
          <Input
            id="cs-term"
            disabled={!canManage}
            {...form.register("termLabel")}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="cs-tagline">Club Tagline</Label>
        <Input
          id="cs-tagline"
          disabled={!canManage}
          {...form.register("tagline")}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="cs-inst">Institution / University</Label>
          <Input
            id="cs-inst"
            disabled={!canManage}
            {...form.register("institutionName")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cs-college">School / College</Label>
          <Input
            id="cs-college"
            disabled={!canManage}
            {...form.register("collegeName")}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="cs-desc">Club Description</Label>
        <Textarea
          id="cs-desc"
          disabled={!canManage}
          {...form.register("description")}
        />
      </div>

      {canManage ? (
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Club Settings"
          )}
        </Button>
      ) : null}
    </form>
  );
}
