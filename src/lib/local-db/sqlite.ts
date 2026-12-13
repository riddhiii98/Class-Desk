import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const BOOLEAN_COLUMNS: Record<string, readonly string[]> = {
  announcements: ["pinned"],
  notifications: ["is_read"],
  event_reports: ["is_ai_generated"],
};

const JSON_COLUMNS: Record<string, readonly string[]> = {
  profiles: ["notification_preferences"],
  clubs: ["settings"],
  events: ["checklist"],
  activity_logs: ["metadata"],
  event_reports: ["metrics"],
  event_templates: ["default_checklist", "default_tasks"],
};

const INTEGER_COLUMNS: Record<string, readonly string[]> = {
  profiles: ["graduation_year"],
  tasks: ["position"],
  task_attachments: ["size_bytes"],
};

let dbInstance: DatabaseSync | null = null;
let initializedPath: string | null = null;

function resolveDbPath(): string {
  const custom = process.env.CLUB_DESK_LOCAL_DB_PATH?.trim();
  if (custom) return custom;
  if (process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), "club-desk-data", "club-desk.db");
  }
  return path.join(process.cwd(), "data", "club-desk.db");
}

function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPasswordSync(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function getLocalDatabase(): DatabaseSync {
  const dbPath = resolveDbPath();
  if (dbInstance && initializedPath === dbPath) {
    return dbInstance;
  }

  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");

  createLocalSchema(db);
  seedInitialDataIfEmpty(db);

  dbInstance = db;
  initializedPath = dbPath;
  return db;
}

export function resetLocalDatabaseCache() {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close errors during test resets
    }
  }
  dbInstance = null;
  initializedPath = null;
}

function createLocalSchema(db: DatabaseSync) {
  db.exec(`
    create table if not exists auth_users (
      id text primary key,
      email text not null unique,
      password_hash text not null,
      full_name text not null default '',
      created_at text not null
    );

    create table if not exists profiles (
      id text primary key references auth_users(id) on delete cascade,
      full_name text not null default '',
      email text not null,
      avatar_url text,
      phone text,
      department text,
      graduation_year integer,
      bio text,
      notification_preferences text not null default '{"task_assigned":true,"deadline_reminder":true,"blocker_updates":true,"announcements":true}',
      created_at text not null,
      updated_at text not null
    );

    create table if not exists clubs (
      id text primary key,
      name text not null,
      slug text not null unique,
      tagline text not null default 'One Platform. Every Club. Everything Organized.',
      description text,
      institution_name text,
      college_name text,
      term_label text not null default 'Academic Year 2026-27',
      logo_url text,
      settings text not null default '{"allow_member_blocker_reports":true,"default_reminder_hours":24}',
      created_by text references profiles(id) on delete set null,
      created_at text not null,
      updated_at text not null
    );

    create table if not exists club_members (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      user_id text not null references profiles(id) on delete cascade,
      role text not null default 'member',
      status text not null default 'active',
      title text,
      invited_by text references profiles(id) on delete set null,
      joined_at text not null,
      created_at text not null,
      updated_at text not null,
      unique (club_id, user_id)
    );

    create table if not exists teams (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      name text not null,
      description text,
      lead_member_id text references club_members(id) on delete set null,
      color text not null default '#2563EB',
      created_at text not null,
      updated_at text not null,
      unique (club_id, name)
    );

    create table if not exists team_members (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      team_id text not null references teams(id) on delete cascade,
      member_id text not null references club_members(id) on delete cascade,
      joined_at text not null,
      unique (team_id, member_id)
    );

    create table if not exists events (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      title text not null,
      description text,
      category text not null default 'General',
      starts_at text not null,
      ends_at text,
      venue text,
      organizer_id text references club_members(id) on delete set null,
      status text not null default 'planning',
      checklist text not null default '[]',
      created_by text references club_members(id) on delete set null,
      created_at text not null,
      updated_at text not null
    );

    create table if not exists event_teams (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      event_id text not null references events(id) on delete cascade,
      team_id text not null references teams(id) on delete cascade,
      assigned_at text not null,
      unique (event_id, team_id)
    );

    create table if not exists tasks (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      event_id text references events(id) on delete set null,
      team_id text references teams(id) on delete set null,
      assignee_id text references club_members(id) on delete set null,
      created_by text references club_members(id) on delete set null,
      title text not null,
      description text,
      priority text not null default 'medium',
      status text not null default 'pending',
      start_date text,
      due_date text,
      position integer not null default 0,
      completed_at text,
      created_at text not null,
      updated_at text not null
    );

    create table if not exists task_comments (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      task_id text not null references tasks(id) on delete cascade,
      author_id text references club_members(id) on delete set null,
      body text not null,
      created_at text not null,
      updated_at text not null
    );

    create table if not exists task_attachments (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      task_id text not null references tasks(id) on delete cascade,
      uploaded_by text references club_members(id) on delete set null,
      file_name text not null,
      storage_path text not null,
      mime_type text not null,
      size_bytes integer not null,
      created_at text not null
    );

    create table if not exists blockers (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      event_id text references events(id) on delete set null,
      task_id text references tasks(id) on delete set null,
      reported_by text references club_members(id) on delete set null,
      owner_id text references club_members(id) on delete set null,
      title text not null,
      description text not null,
      urgency text not null default 'medium',
      status text not null default 'open',
      resolution_notes text,
      resolved_at text,
      created_at text not null,
      updated_at text not null
    );

    create table if not exists announcements (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      event_id text references events(id) on delete set null,
      author_id text references club_members(id) on delete set null,
      title text not null,
      body text not null,
      pinned integer not null default 0,
      priority text not null default 'normal',
      created_at text not null,
      updated_at text not null
    );

    create table if not exists notifications (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      user_id text not null references profiles(id) on delete cascade,
      type text not null,
      title text not null,
      message text not null,
      entity_type text,
      entity_id text,
      dedupe_key text,
      is_read integer not null default 0,
      read_at text,
      created_at text not null
    );

    create unique index if not exists notifications_dedupe_idx
      on notifications(user_id, dedupe_key)
      where dedupe_key is not null;

    create table if not exists activity_logs (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      actor_id text references club_members(id) on delete set null,
      action text not null,
      entity_type text not null,
      entity_id text,
      summary text not null,
      metadata text not null default '{}',
      created_at text not null
    );

    create table if not exists event_reports (
      id text primary key,
      club_id text not null references clubs(id) on delete cascade,
      event_id text not null references events(id) on delete cascade,
      generated_by text references club_members(id) on delete set null,
      health_status text not null,
      metrics text not null default '{}',
      summary_markdown text not null,
      is_ai_generated integer not null default 0,
      created_at text not null
    );

    create table if not exists event_templates (
      id text primary key,
      club_id text references clubs(id) on delete cascade,
      name text not null,
      category text not null default 'General',
      description text,
      default_checklist text not null default '[]',
      default_tasks text not null default '[]',
      created_by text references profiles(id) on delete set null,
      created_at text not null
    );
  `);
}

function seedInitialDataIfEmpty(db: DatabaseSync) {
  const existingUsers = db
    .prepare("select count(*) as cnt from auth_users")
    .get() as { cnt: number };
  if (existingUsers.cnt > 0) return;

  const now = new Date();
  const nowIso = now.toISOString();
  const plusDays = (days: number) =>
    new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

  const passwordHash = hashPasswordSync("ClubDesk2026!");

  const adminUserId = "10000000-0000-4000-8000-000000000001";
  const secUserId = "10000000-0000-4000-8000-000000000002";
  const leadUserId = "10000000-0000-4000-8000-000000000003";
  const memberUserId = "10000000-0000-4000-8000-000000000004";

  const users = [
    {
      id: adminUserId,
      email: "admin@clubdesk.local",
      name: "Aarav Sharma",
      dept: "Computer Science",
      year: 2027,
      role: "admin",
      title: "Club President & Admin",
      memberId: "20000000-0000-4000-8000-000000000001",
    },
    {
      id: secUserId,
      email: "secretary@clubdesk.local",
      name: "Priya Nair",
      dept: "Electronics & ECE",
      year: 2027,
      role: "secretary",
      title: "General Secretary",
      memberId: "20000000-0000-4000-8000-000000000002",
    },
    {
      id: leadUserId,
      email: "lead@clubdesk.local",
      name: "Rohan Verma",
      dept: "Mechanical Engineering",
      year: 2028,
      role: "team_lead",
      title: "Logistics Lead",
      memberId: "20000000-0000-4000-8000-000000000003",
    },
    {
      id: memberUserId,
      email: "member@clubdesk.local",
      name: "Ananya Iyer",
      dept: "Design & Media",
      year: 2028,
      role: "member",
      title: "Creative Coordinator",
      memberId: "20000000-0000-4000-8000-000000000004",
    },
  ];

  const clubId = "30000000-0000-4000-8000-000000000001";
  const insertUser = db.prepare(
    "insert into auth_users (id, email, password_hash, full_name, created_at) values (?, ?, ?, ?, ?)"
  );
  const insertProfile = db.prepare(
    "insert into profiles (id, full_name, email, department, graduation_year, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?)"
  );

  for (const u of users) {
    insertUser.run(u.id, u.email, passwordHash, u.name, nowIso);
    insertProfile.run(u.id, u.name, u.email, u.dept, u.year, nowIso, nowIso);
  }

  db.prepare(
    "insert into clubs (id, name, slug, tagline, description, institution_name, term_label, created_by, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    clubId,
    "Nova Makers Club",
    "nova-makers-club",
    "One Platform. Every Club. Everything Organized.",
    "Student engineering, design, and hackathon society coordinating campus workshops and annual tech fests.",
    "Sync Sphere Institute of Technology",
    "Academic Year 2026-27",
    adminUserId,
    nowIso,
    nowIso
  );

  const insertMember = db.prepare(
    "insert into club_members (id, club_id, user_id, role, status, title, joined_at, created_at, updated_at) values (?, ?, ?, ?, 'active', ?, ?, ?, ?)"
  );
  for (const u of users) {
    insertMember.run(
      u.memberId,
      clubId,
      u.id,
      u.role,
      u.title,
      nowIso,
      nowIso,
      nowIso
    );
  }

  const logisticsTeamId = "40000000-0000-4000-8000-000000000001";
  const designTeamId = "40000000-0000-4000-8000-000000000002";

  db.prepare(
    "insert into teams (id, club_id, name, description, lead_member_id, color, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    logisticsTeamId,
    clubId,
    "Logistics & Venue",
    "Auditorium bookings, AV setup, registration desk, and vendor coordination.",
    users[2]!.memberId,
    "#2563EB",
    nowIso,
    nowIso
  );

  db.prepare(
    "insert into teams (id, club_id, name, description, lead_member_id, color, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    designTeamId,
    clubId,
    "Design & Outreach",
    "Posters, social announcements, participant badges, and stage backdrops.",
    users[3]!.memberId,
    "#4F46E5",
    nowIso,
    nowIso
  );

  db.prepare(
    "insert into team_members (id, club_id, team_id, member_id, joined_at) values (?, ?, ?, ?, ?)"
  ).run(
    crypto.randomUUID(),
    clubId,
    logisticsTeamId,
    users[2]!.memberId,
    nowIso
  );
  db.prepare(
    "insert into team_members (id, club_id, team_id, member_id, joined_at) values (?, ?, ?, ?, ?)"
  ).run(
    crypto.randomUUID(),
    clubId,
    designTeamId,
    users[3]!.memberId,
    nowIso
  );

  const event1Id = "50000000-0000-4000-8000-000000000001";
  const event2Id = "50000000-0000-4000-8000-000000000002";

  db.prepare(
    "insert into events (id, club_id, title, description, category, starts_at, ends_at, venue, organizer_id, status, checklist, created_by, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    event1Id,
    clubId,
    "Winter Innovation Hackathon",
    "24-hour student build sprint with hardware prototyping kits and alumni mentorship.",
    "Hackathon",
    plusDays(8),
    plusDays(9),
    "Main Innovation Auditorium",
    users[1]!.memberId,
    "active",
    JSON.stringify([
      { id: "chk-1", label: "Confirm auditorium & lab access", done: true },
      { id: "chk-2", label: "Publish participant RSVP form", done: true },
      { id: "chk-3", label: "Verify extension boards & Wi-Fi", done: false },
      { id: "chk-4", label: "Confirm judge rubric sheets", done: false },
    ]),
    users[1]!.memberId,
    nowIso,
    nowIso
  );

  db.prepare(
    "insert into events (id, club_id, title, description, category, starts_at, ends_at, venue, organizer_id, status, checklist, created_by, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    event2Id,
    clubId,
    "UI/UX & Rapid Prototyping Workshop",
    "Hands-on evening session introducing Figma workflows and product pitching.",
    "Workshop",
    plusDays(15),
    plusDays(15),
    "Seminar Hall B-204",
    users[0]!.memberId,
    "planning",
    JSON.stringify([
      { id: "chk-5", label: "Confirm speaker slides", done: true },
      { id: "chk-6", label: "Book Seminar Hall B-204", done: false },
    ]),
    users[0]!.memberId,
    nowIso,
    nowIso
  );

  db.prepare(
    "insert into event_teams (id, club_id, event_id, team_id, assigned_at) values (?, ?, ?, ?, ?)"
  ).run(crypto.randomUUID(), clubId, event1Id, logisticsTeamId, nowIso);
  db.prepare(
    "insert into event_teams (id, club_id, event_id, team_id, assigned_at) values (?, ?, ?, ?, ?)"
  ).run(crypto.randomUUID(), clubId, event1Id, designTeamId, nowIso);

  const task1Id = "60000000-0000-4000-8000-000000000001";
  const task2Id = "60000000-0000-4000-8000-000000000002";
  const task3Id = "60000000-0000-4000-8000-000000000003";
  const task4Id = "60000000-0000-4000-8000-000000000004";

  const insertTask = db.prepare(
    "insert into tasks (id, club_id, event_id, team_id, assignee_id, created_by, title, description, priority, status, due_date, completed_at, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  insertTask.run(
    task1Id,
    clubId,
    event1Id,
    logisticsTeamId,
    users[2]!.memberId,
    users[1]!.memberId,
    "Reserve auditorium sound system & 24 power strips",
    "Coordinate with campus electrical maintenance before Friday afternoon.",
    "high",
    "completed",
    plusDays(2),
    nowIso,
    nowIso,
    nowIso
  );
  insertTask.run(
    task2Id,
    clubId,
    event1Id,
    designTeamId,
    users[3]!.memberId,
    users[1]!.memberId,
    "Finalize hackathon participant badges & standees",
    "Export print-ready PDFs for 150 attendees.",
    "high",
    "in_progress",
    plusDays(1),
    null,
    nowIso,
    nowIso
  );
  insertTask.run(
    task3Id,
    clubId,
    event1Id,
    logisticsTeamId,
    users[2]!.memberId,
    users[1]!.memberId,
    "Obtain Dean Office overnight lab clearance",
    "Required for 24-hour stay inside Innovation Auditorium.",
    "urgent",
    "blocked",
    plusDays(-1),
    null,
    nowIso,
    nowIso
  );
  insertTask.run(
    task4Id,
    clubId,
    event2Id,
    designTeamId,
    users[3]!.memberId,
    users[0]!.memberId,
    "Publish registration poster for Prototyping Workshop",
    "Share across campus notice boards after hall confirmation.",
    "medium",
    "pending",
    plusDays(6),
    null,
    nowIso,
    nowIso
  );

  db.prepare(
    "insert into blockers (id, club_id, event_id, task_id, reported_by, owner_id, title, description, urgency, status, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    "70000000-0000-4000-8000-000000000001",
    clubId,
    event1Id,
    task3Id,
    users[2]!.memberId,
    users[1]!.memberId,
    "Waiting on Student Affairs overnight hall sign-off",
    "Submitted security roster yesterday; need faculty advisor counter-signature to unlock overnight access.",
    "high",
    "under_review",
    nowIso,
    nowIso
  );

  db.prepare(
    "insert into announcements (id, club_id, event_id, author_id, title, body, pinned, priority, created_at, updated_at) values (?, ?, ?, ?, ?, ?, 1, 'important', ?, ?)"
  ).run(
    "80000000-0000-4000-8000-000000000001",
    clubId,
    event1Id,
    users[1]!.memberId,
    "All Hackathon Leads: Dry-Run Check-In This Thursday 5 PM",
    "Please update your task statuses and report any remaining vendor blockers inside Club Desk before Thursday's dry-run meeting.",
    nowIso,
    nowIso
  );

  db.prepare(
    "insert into activity_logs (id, club_id, actor_id, action, entity_type, entity_id, summary, metadata, created_at) values (?, ?, ?, ?, ?, ?, ?, '{}', ?)"
  ).run(
    crypto.randomUUID(),
    clubId,
    users[1]!.memberId,
    "event.created",
    "event",
    event1Id,
    'Scheduled event "Winter Innovation Hackathon"',
    nowIso
  );

  db.prepare(
    "insert into activity_logs (id, club_id, actor_id, action, entity_type, entity_id, summary, metadata, created_at) values (?, ?, ?, ?, ?, ?, ?, '{}', ?)"
  ).run(
    crypto.randomUUID(),
    clubId,
    users[2]!.memberId,
    "blocker.reported",
    "blocker",
    "70000000-0000-4000-8000-000000000001",
    'Reported high blocker "Waiting on Student Affairs overnight hall sign-off"',
    nowIso
  );

  const insertTpl = db.prepare(
    "insert into event_templates (id, club_id, name, category, description, default_checklist, default_tasks, created_by, created_at) values (?, null, ?, ?, ?, ?, ?, ?, ?)"
  );
  insertTpl.run(
    "90000000-0000-4000-8000-000000000001",
    "College Tech Hackathon",
    "Technical",
    "24-hour student hackathon checklist and core logistics tasks.",
    JSON.stringify([
      "Confirm auditorium & lab booking",
      "Publish registration form",
      "Finalize mentor & judge panel",
      "Arrange Wi-Fi & power strips",
    ]),
    JSON.stringify([
      { title: "Book main auditorium & breakout rooms", priority: "high" },
      { title: "Confirm sponsors & prize pool", priority: "high" },
      { title: "Prepare judging rubric sheet", priority: "medium" },
    ]),
    adminUserId,
    nowIso
  );
  insertTpl.run(
    "90000000-0000-4000-8000-000000000002",
    "Guest Speaker Workshop",
    "Workshop",
    "Standard 2-hour hands-on seminar and Q&A event template.",
    JSON.stringify([
      "Confirm speaker bio & slides",
      "Test projector & mic setup",
      "Prepare feedback QR form",
    ]),
    JSON.stringify([
      { title: "Design event poster & social post", priority: "medium" },
      { title: "Reserve seminar hall & AV support", priority: "high" },
    ]),
    adminUserId,
    nowIso
  );
}

export function serializeValueForTable(
  table: string,
  column: string,
  value: unknown
): string | number | null {
  if (value === undefined || value === null) return null;
  if (BOOLEAN_COLUMNS[table]?.includes(column)) {
    return value ? 1 : 0;
  }
  if (JSON_COLUMNS[table]?.includes(column)) {
    return typeof value === "string" ? value : JSON.stringify(value);
  }
  if (INTEGER_COLUMNS[table]?.includes(column)) {
    return typeof value === "number" ? value : Number(value);
  }
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "object") return JSON.stringify(value);
  return value as string | number;
}

export function deserializeRow(
  table: string,
  row: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...row };
  for (const col of BOOLEAN_COLUMNS[table] ?? []) {
    if (col in out) {
      out[col] = Boolean(out[col]);
    }
  }
  for (const col of JSON_COLUMNS[table] ?? []) {
    if (typeof out[col] === "string") {
      try {
        out[col] = JSON.parse(out[col] as string);
      } catch {
        // leave raw string if unparseable
      }
    }
  }
  return out;
}

export function hashLocalPassword(password: string): string {
  return hashPasswordSync(password);
}
