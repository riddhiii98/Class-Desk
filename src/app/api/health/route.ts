import { NextResponse } from "next/server";
import { getEnvironmentStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = getEnvironmentStatus();

  return NextResponse.json({
    status: "ok",
    application: "Club Desk",
    timestamp: new Date().toISOString(),
    environment: {
      databaseConnected: env.databaseConnected,
      databaseMode: env.databaseMode,
      supabaseConfigured: env.supabaseConfigured,
      aiConfigured: env.aiConfigured,
      aiProvider: env.aiProvider,
    },
  });
}
