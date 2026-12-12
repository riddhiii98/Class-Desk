"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AlertCircle, Loader2 } from "lucide-react";
import { createClubWorkspaceAction } from "@/actions/club";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClubSchema } from "@/lib/validation/auth";
import type { z } from "zod";

type FormValues = z.input<typeof createClubSchema>;

export function OnboardingClubForm() {
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(createClubSchema),
    defaultValues: {
      name: "",
      tagline: "One Platform. Every Club. Everything Organized.",
      institutionName: "",
      termLabel: "Academic Year 2026-27",
    },
  });

  async function onSubmit(values: FormValues) {
    setError(null);
    const res = await createClubWorkspaceAction(values);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="club-name">Club Name</Label>
        <Input
          id="club-name"
          placeholder="e.g., Nova Makers Club"
          {...form.register("name")}
        />
        {form.formState.errors.name ? (
          <p className="text-xs text-destructive">
            {form.formState.errors.name.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="club-institution">College / Institution (optional)</Label>
        <Input
          id="club-institution"
          placeholder="e.g., National Institute of Technology"
          {...form.register("institutionName")}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="club-term">Active Term</Label>
        <Input
          id="club-term"
          placeholder="Academic Year 2026-27"
          {...form.register("termLabel")}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="club-tagline">Tagline</Label>
        <Input
          id="club-tagline"
          placeholder="One Platform. Every Club. Everything Organized."
          {...form.register("tagline")}
        />
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Creating club workspace...
          </>
        ) : (
          "Create Club Workspace"
        )}
      </Button>
    </form>
  );
}
