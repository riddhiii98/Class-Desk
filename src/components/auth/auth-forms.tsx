"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
} from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type ResetPasswordInput,
} from "@/lib/validation/auth";
import { z } from "zod";

const registerFormSchema = registerSchema.extend({
  clubName: z.string().trim().max(80).optional(),
});
type RegisterFormValues = z.infer<typeof registerFormSchema>;

function StatusAlert({
  type,
  message,
}: {
  type: "error" | "success";
  message: string;
}) {
  return (
    <div
      role="alert"
      className={
        type === "error"
          ? "flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          : "flex items-start gap-2.5 rounded-lg border border-success/30 bg-success/10 p-3 text-xs text-success"
      }
    >
      {type === "error" ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>{message}</span>
    </div>
  );
}

export function LoginForm({ nextPath = "/dashboard" }: { nextPath?: string }) {
  const router = useRouter();
  const [feedback, setFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginInput) {
    setFeedback(null);
    const res = await loginAction(values);
    if (!res.ok) {
      setFeedback({ type: "error", message: res.message });
      return;
    }
    router.push(nextPath);
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {feedback ? <StatusAlert {...feedback} /> : null}

      <div className="space-y-1.5">
        <Label htmlFor="login-email">Email</Label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="secretary@college.edu"
          {...form.register("email")}
        />
        {form.formState.errors.email ? (
          <p className="text-xs text-destructive">
            {form.formState.errors.email.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="login-password">Password</Label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          {...form.register("password")}
        />
        {form.formState.errors.password ? (
          <p className="text-xs text-destructive">
            {form.formState.errors.password.message}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Signing in...
          </>
        ) : (
          "Sign In"
        )}
      </Button>
    </form>
  );
}

const LOCAL_STARTER_ACCOUNTS = [
  { email: "admin@clubdesk.local", label: "Admin (Aarav Sharma)" },
  { email: "secretary@clubdesk.local", label: "Secretary (Priya Nair)" },
  { email: "lead@clubdesk.local", label: "Team Lead (Rohan Verma)" },
  { email: "member@clubdesk.local", label: "Member (Ananya Iyer)" },
] as const;

export function LocalQuickLoginButtons({
  nextPath = "/dashboard",
}: {
  nextPath?: string;
}) {
  const router = useRouter();
  const [busyEmail, setBusyEmail] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function quickSignIn(email: string) {
    setError(null);
    setBusyEmail(email);
    const res = await loginAction({ email, password: "ClubDesk2026!" });
    setBusyEmail(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    router.push(nextPath);
    router.refresh();
  }

  return (
    <div className="space-y-2.5 rounded-lg border border-border bg-muted/40 p-3.5">
      <p className="text-xs font-semibold text-foreground">
        Local SQLite Quick Sign-In (Nova Makers Club)
      </p>
      <p className="text-[11px] text-muted-foreground">
        Pre-seeded local accounts (password: <code>ClubDesk2026!</code>). All
        edits save directly to <code>data/club-desk.db</code>.
      </p>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <div className="grid grid-cols-2 gap-2">
        {LOCAL_STARTER_ACCOUNTS.map((acc) => (
          <Button
            key={acc.email}
            type="button"
            variant="outline"
            size="sm"
            className="justify-start text-xs"
            disabled={busyEmail !== null}
            onClick={() => quickSignIn(acc.email)}
          >
            {busyEmail === acc.email ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            <span className="truncate">{acc.label}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [feedback, setFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      clubName: "",
    },
  });

  async function onSubmit(values: RegisterFormValues) {
    setFeedback(null);
    const res = await registerAction({
      fullName: values.fullName,
      email: values.email,
      password: values.password,
      clubName: values.clubName ?? "",
    });
    if (!res.ok) {
      setFeedback({ type: "error", message: res.message });
      return;
    }
    if (res.requiresEmailVerification) {
      setFeedback({ type: "success", message: res.message });
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {feedback ? <StatusAlert {...feedback} /> : null}

      <div className="space-y-1.5">
        <Label htmlFor="reg-name">Full Name</Label>
        <Input
          id="reg-name"
          placeholder="Aarav Sharma"
          autoComplete="name"
          {...form.register("fullName")}
        />
        {form.formState.errors.fullName ? (
          <p className="text-xs text-destructive">
            {form.formState.errors.fullName.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-email">College Email</Label>
        <Input
          id="reg-email"
          type="email"
          autoComplete="email"
          placeholder="aarav@college.edu"
          {...form.register("email")}
        />
        {form.formState.errors.email ? (
          <p className="text-xs text-destructive">
            {form.formState.errors.email.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-password">Password</Label>
        <Input
          id="reg-password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          {...form.register("password")}
        />
        {form.formState.errors.password ? (
          <p className="text-xs text-destructive">
            {form.formState.errors.password.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-club">
          Club Workspace Name{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="reg-club"
          placeholder="e.g., Nova Makers Club"
          {...form.register("clubName")}
        />
        <p className="text-[11px] text-muted-foreground">
          Leave blank if you are joining an existing club later.
        </p>
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Creating account...
          </>
        ) : (
          "Create Account"
        )}
      </Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [feedback, setFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordInput) {
    setFeedback(null);
    const res = await forgotPasswordAction(values);
    setFeedback({
      type: res.ok ? "success" : "error",
      message: res.message,
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {feedback ? <StatusAlert {...feedback} /> : null}

      <div className="space-y-1.5">
        <Label htmlFor="forgot-email">Email Address</Label>
        <Input
          id="forgot-email"
          type="email"
          placeholder="you@college.edu"
          {...form.register("email")}
        />
        {form.formState.errors.email ? (
          <p className="text-xs text-destructive">
            {form.formState.errors.email.message}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Sending reset link...
          </>
        ) : (
          "Send Reset Link"
        )}
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const [feedback, setFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  async function onSubmit(values: ResetPasswordInput) {
    setFeedback(null);
    const res = await resetPasswordAction(values);
    if (!res.ok) {
      setFeedback({ type: "error", message: res.message });
      return;
    }
    setFeedback({ type: "success", message: res.message });
    setTimeout(() => router.push("/dashboard"), 1200);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {feedback ? <StatusAlert {...feedback} /> : null}

      <div className="space-y-1.5">
        <Label htmlFor="reset-password">New Password</Label>
        <Input
          id="reset-password"
          type="password"
          placeholder="At least 8 characters"
          {...form.register("password")}
        />
        {form.formState.errors.password ? (
          <p className="text-xs text-destructive">
            {form.formState.errors.password.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reset-confirm">Confirm New Password</Label>
        <Input
          id="reset-confirm"
          type="password"
          placeholder="Repeat your new password"
          {...form.register("confirmPassword")}
        />
        {form.formState.errors.confirmPassword ? (
          <p className="text-xs text-destructive">
            {form.formState.errors.confirmPassword.message}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Updating password...
          </>
        ) : (
          "Update Password"
        )}
      </Button>
    </form>
  );
}
