"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPublicEnv } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import { createServerSupabaseClient } from "@/lib/supabase/server";

async function resolveAppOrigin(): Promise<string> {
  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  try {
    const hdrs = await headers();
    const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host");
    const proto = hdrs.get("x-forwarded-proto") ?? "https";
    if (host && !host.startsWith("localhost")) {
      return `${proto}://${host}`;
    }
    if (host) {
      return `http://${host}`;
    }
  } catch {
    // Fallback outside request context
  }
  return NEXT_PUBLIC_APP_URL;
}
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation/auth";

export interface ActionResult {
  ok: boolean;
  message: string;
}

export async function loginAction(formData: {
  email: string;
  password: string;
}): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid credentials.",
    };
  }

  const rate = checkRateLimit(
    `auth:login:${parsed.data.email.toLowerCase()}`,
    10,
    60_000
  );
  if (!rate.allowed) {
    return {
      ok: false,
      message: `Too many sign-in attempts. Please wait ${rate.retryAfterSeconds}s and try again.`,
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      message:
        "Supabase is not configured. Open Setup Guide to connect your database.",
    };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/", "layout");
  return { ok: true, message: "Signed in successfully." };
}

export async function registerAction(formData: {
  fullName: string;
  email: string;
  password: string;
  clubName?: string;
}): Promise<ActionResult & { requiresEmailVerification?: boolean }> {
  const parsed = registerSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid registration details.",
    };
  }

  const rate = checkRateLimit(
    `auth:register:${parsed.data.email.toLowerCase()}`,
    5,
    60_000
  );
  if (!rate.allowed) {
    return {
      ok: false,
      message: `Too many registration attempts. Please retry in ${rate.retryAfterSeconds}s.`,
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      message:
        "Supabase is not configured. Open Setup Guide to connect your database.",
    };
  }

  const appOrigin = await resolveAppOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${appOrigin}/auth/callback`,
      data: {
        full_name: parsed.data.fullName,
      },
    },
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/", "layout");

  if (!data.session) {
    return {
      ok: true,
      requiresEmailVerification: true,
      message:
        "Account created! Check your email for the verification link before signing in.",
    };
  }

  return {
    ok: true,
    requiresEmailVerification: false,
    message: "Account created successfully.",
  };
}

export async function forgotPasswordAction(formData: {
  email: string;
}): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Enter a valid email address.",
    };
  }

  const rate = checkRateLimit(
    `auth:reset:${parsed.data.email.toLowerCase()}`,
    5,
    60_000
  );
  if (!rate.allowed) {
    return {
      ok: false,
      message: `Too many password reset requests. Retry in ${rate.retryAfterSeconds}s.`,
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      message: "Supabase is not configured yet.",
    };
  }

  const appOrigin = await resolveAppOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${appOrigin}/auth/callback?next=/reset-password`,
    }
  );

  if (error) {
    return { ok: false, message: error.message };
  }

  return {
    ok: true,
    message:
      "If an account exists for that email, a password reset link has been sent.",
  };
}

export async function resetPasswordAction(formData: {
  password: string;
  confirmPassword: string;
}): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid password.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured yet." };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { ok: false, message: error.message };
  }

  return {
    ok: true,
    message: "Password updated. You can now continue to your dashboard.",
  };
}

export async function logoutAction() {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
