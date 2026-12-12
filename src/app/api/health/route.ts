import { NextResponse } from "next/server";
import { getEnvironmentStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = getEnvironmentStatus();

  return NextResponse.json({
    status: "ok",
    application: "Club Desk",
    phase: 1,
    timestamp: new Date().toISOString(),
    environment: {
      supabaseConfigured: env.supabaseConfigured,
      aiConfigured: env.aiConfigured,
      aiProvider: env.aiProvider,
    },
  });
}
