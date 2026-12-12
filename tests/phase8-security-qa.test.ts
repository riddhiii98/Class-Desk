import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { POST as postAi } from "@/app/api/ai/route";
import { GET as getExport } from "@/app/api/reports/export/route";
import { SIDEBAR_NAV_ITEMS } from "@/lib/constants/navigation";
import {
  isSafeRelativeRedirect,
  sanitizePlainText,
} from "@/lib/security/sanitize";

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe("Phase 8 Security & Architecture Audit", () => {
  const srcRoot = path.join(process.cwd(), "src");
  const allFiles = collectSourceFiles(srcRoot);

  it("never exposes server-only secrets or admin modules in client components", () => {
    const clientFiles = allFiles.filter((file) => {
      const content = fs.readFileSync(file, "utf8").trimStart();
      return content.startsWith('"use client"') || content.startsWith("'use client'");
    });

    expect(clientFiles.length).toBeGreaterThan(5);

    for (const file of clientFiles) {
      const content = fs.readFileSync(file, "utf8");
      expect(content).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
      expect(content).not.toContain("@/lib/supabase/admin");
      expect(content).not.toContain("@/lib/ai/provider");
    }
  });

  it("does not use dangerouslySetInnerHTML anywhere in src/", () => {
    for (const file of allFiles) {
      const content = fs.readFileSync(file, "utf8");
      expect(content).not.toContain("dangerouslySetInnerHTML");
    }
  });

  it("has a real page.tsx for every sidebar navigation item and core public route", () => {
    const appDir = path.join(srcRoot, "app");
    const routePages = collectSourceFiles(appDir)
      .filter((f) => path.basename(f) === "page.tsx")
      .map((f) => {
        const rel = path.relative(appDir, path.dirname(f)).replace(/\\/g, "/");
        const clean = rel
          .split("/")
          .filter((seg) => !(seg.startsWith("(") && seg.endsWith(")")))
          .join("/");
        return `/${clean}`;
      });

    for (const item of SIDEBAR_NAV_ITEMS) {
      expect(routePages).toContain(item.href);
    }

    const requiredRoutes = [
      "/",
      "/login",
      "/register",
      "/forgot-password",
      "/reset-password",
      "/setup",
      "/onboarding",
      "/events/new",
      "/members",
      "/notifications",
      "/settings/club",
    ];
    for (const route of requiredRoutes) {
      expect(routePages).toContain(route);
    }
  });

  it("blocks open-redirect payloads and strips control characters", () => {
    expect(isSafeRelativeRedirect("/events/123?tab=tasks")).toBe(
      "/events/123?tab=tasks"
    );
    expect(isSafeRelativeRedirect("https://evil.example")).toBe("/dashboard");
    expect(isSafeRelativeRedirect("//evil.example")).toBe("/dashboard");
    expect(isSafeRelativeRedirect("/\\evil")).toBe("/dashboard");
    expect(sanitizePlainText("  Hello\u0000 Club\u0007 ")).toBe("Hello Club");
  });

  it("serves /api/health safely and blocks unconfigured/unauthenticated /api/ai and /api/reports/export", async () => {
    const healthRes = await getHealth();
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as {
      status: string;
      application: string;
    };
    expect(healthJson.status).toBe("ok");
    expect(healthJson.application).toBe("Club Desk");

    const aiRes = await postAi(
      new Request("http://localhost:3000/api/ai", {
        method: "POST",
        body: JSON.stringify({ mode: "weekly_summary" }),
      })
    );
    expect([401, 503]).toContain(aiRes.status);

    const exportRes = await getExport(
      new Request("http://localhost:3000/api/reports/export?format=csv&scope=tasks")
    );
    expect([401, 403]).toContain(exportRes.status);
  });
});
