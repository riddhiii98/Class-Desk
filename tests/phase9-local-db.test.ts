import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createLocalDbClient } from "@/lib/local-db/client";
import {
  createLocalSessionToken,
  verifyLocalSessionToken,
} from "@/lib/local-db/session-cookie";
import { resetLocalDatabaseCache } from "@/lib/local-db/sqlite";

describe("Local SQLite Database Adapter & Signed Sessions", () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "club-desk-db-"));
  const tempDbPath = path.join(tempDir, "test-club-desk.db");

  beforeAll(() => {
    process.env.CLUB_DESK_LOCAL_DB_PATH = tempDbPath;
    process.env.CLUB_DESK_LOCAL_SECRET = "test-secret-key-at-least-32-chars-long";
    resetLocalDatabaseCache();
  });

  afterAll(() => {
    resetLocalDatabaseCache();
    delete process.env.CLUB_DESK_LOCAL_DB_PATH;
    delete process.env.CLUB_DESK_LOCAL_SECRET;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("seeds starter club, events, tasks, blockers, and templates on initialization", async () => {
    const db = createLocalDbClient();
    const { data: clubs, error: clubErr } = await db.from("clubs").select("*");
    expect(clubErr).toBeNull();
    expect(clubs).toHaveLength(1);
    expect(clubs?.[0]?.name).toBe("Nova Makers Club");

    const { data: templates } = await db
      .from("event_templates")
      .select("*")
      .or("club_id.is.null,club_id.eq.30000000-0000-4000-8000-000000000001");
    expect(templates?.length).toBeGreaterThanOrEqual(2);
  });

  it("persists inserts, JSON/boolean serialization, updates, and deletes", async () => {
    const db = createLocalDbClient();
    const clubId = "30000000-0000-4000-8000-000000000001";

    const { data: created, error: insertErr } = await db
      .from("events")
      .insert({
        club_id: clubId,
        title: "SQLite Live Verification Event",
        category: "Workshop",
        starts_at: "2026-12-25T10:00:00.000Z",
        status: "planning",
        checklist: [{ id: "c1", label: "Test Room", done: false }],
      })
      .select("id")
      .single();

    expect(insertErr).toBeNull();
    expect(created?.id).toBeTruthy();

    const { data: fetched } = await db
      .from("events")
      .select("*")
      .eq("id", created!.id)
      .maybeSingle();

    expect(fetched?.title).toBe("SQLite Live Verification Event");
    expect(Array.isArray(fetched?.checklist)).toBe(true);

    await db
      .from("events")
      .update({ status: "active" })
      .eq("id", created!.id)
      .eq("club_id", clubId);

    const { data: updated } = await db
      .from("events")
      .select("status")
      .eq("id", created!.id)
      .single();
    expect(updated?.status).toBe("active");

    await db.from("events").delete().eq("id", created!.id).eq("club_id", clubId);
    const { data: deleted } = await db
      .from("events")
      .select("id")
      .eq("id", created!.id)
      .maybeSingle();
    expect(deleted).toBeNull();
  });

  it("signs and verifies local session tokens while rejecting tampered tokens", () => {
    const token = createLocalSessionToken("user-123");
    expect(verifyLocalSessionToken(token)).toBe("user-123");
    expect(verifyLocalSessionToken(`${token}tampered`)).toBeNull();
    expect(verifyLocalSessionToken(undefined)).toBeNull();
  });
});
