import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional().default(""),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional().default(""),
});

const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),
  CLUB_DESK_AI_PROVIDER: z.enum(["gemini", "openai"]).optional().default("gemini"),
  GEMINI_API_KEY: z.string().optional().default(""),
  OPENAI_API_KEY: z.string().optional().default(""),
  CLUB_DESK_AI_MODEL: z.string().optional().default(""),
});

export interface EnvironmentStatus {
  appUrl: string;
  supabaseConfigured: boolean;
  databaseConnected: boolean;
  databaseMode: "supabase" | "local-sqlite";
  serviceRoleConfigured: boolean;
  aiConfigured: boolean;
  aiProvider: "gemini" | "openai";
}

/** Read and validate public environment configuration safely without crashing builds. */
export function getPublicEnv() {
  const rawAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  return publicEnvSchema.parse({
    NEXT_PUBLIC_APP_URL: rawAppUrl || "http://localhost:3000",
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "",
  });
}

/** Inspect server-side configuration availability without exposing secret values. */
export function getEnvironmentStatus(): EnvironmentStatus {
  const pub = getPublicEnv();
  const srv = serverEnvSchema.parse({
    SUPABASE_SERVICE_ROLE_KEY:
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "",
    CLUB_DESK_AI_PROVIDER:
      process.env.CLUB_DESK_AI_PROVIDER === "openai" ? "openai" : "gemini",
    GEMINI_API_KEY: process.env.GEMINI_API_KEY?.trim() ?? "",
    OPENAI_API_KEY: process.env.OPENAI_API_KEY?.trim() ?? "",
    CLUB_DESK_AI_MODEL: process.env.CLUB_DESK_AI_MODEL?.trim() ?? "",
  });

  const supabaseConfigured =
    Boolean(pub.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(pub.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  const aiConfigured =
    srv.CLUB_DESK_AI_PROVIDER === "openai"
      ? Boolean(srv.OPENAI_API_KEY)
      : Boolean(srv.GEMINI_API_KEY);

  return {
    appUrl: pub.NEXT_PUBLIC_APP_URL,
    supabaseConfigured,
    databaseConnected: true,
    databaseMode: supabaseConfigured ? "supabase" : "local-sqlite",
    serviceRoleConfigured: Boolean(srv.SUPABASE_SERVICE_ROLE_KEY),
    aiConfigured,
    aiProvider: srv.CLUB_DESK_AI_PROVIDER,
  };
}
