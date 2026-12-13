import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import {
  createLocalSessionToken,
  LOCAL_SESSION_COOKIE,
  verifyLocalSessionToken,
} from "@/lib/local-db/session-cookie";
import {
  deserializeRow,
  getLocalDatabase,
  hashLocalPassword,
  serializeValueForTable,
  verifyPasswordSync,
} from "@/lib/local-db/sqlite";
import type { Database } from "@/lib/supabase/types";

type QueryResult<T = unknown> = {
  data: T | null;
  error: { message: string; code?: string } | null;
  count?: number | null;
};

type FilterSpec =
  | { kind: "eq"; column: string; value: unknown }
  | { kind: "neq"; column: string; value: unknown }
  | { kind: "in"; column: string; values: unknown[] }
  | { kind: "not_null"; column: string }
  | { kind: "gte"; column: string; value: unknown }
  | { kind: "or"; expr: string };

interface OrderSpec {
  column: string;
  ascending: boolean;
  nullsFirst?: boolean;
}

function validateIdentifier(name: string): string {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
    throw new Error(`Invalid SQL identifier: ${name}`);
  }
  return name;
}

function buildWhereClause(
  table: string,
  filters: FilterSpec[]
): { sql: string; params: (string | number | null)[] } {
  if (filters.length === 0) return { sql: "", params: [] };
  const clauses: string[] = [];
  const params: (string | number | null)[] = [];

  for (const f of filters) {
    if (f.kind === "eq") {
      const col = validateIdentifier(f.column);
      if (f.value === null) {
        clauses.push(`${col} is null`);
      } else {
        clauses.push(`${col} = ?`);
        params.push(serializeValueForTable(table, col, f.value));
      }
    } else if (f.kind === "neq") {
      const col = validateIdentifier(f.column);
      if (f.value === null) {
        clauses.push(`${col} is not null`);
      } else {
        clauses.push(`${col} != ?`);
        params.push(serializeValueForTable(table, col, f.value));
      }
    } else if (f.kind === "in") {
      const col = validateIdentifier(f.column);
      if (f.values.length === 0) {
        clauses.push("1 = 0");
      } else {
        const placeholders = f.values.map(() => "?").join(", ");
        clauses.push(`${col} in (${placeholders})`);
        for (const v of f.values) {
          params.push(serializeValueForTable(table, col, v));
        }
      }
    } else if (f.kind === "not_null") {
      const col = validateIdentifier(f.column);
      clauses.push(`${col} is not null`);
    } else if (f.kind === "gte") {
      const col = validateIdentifier(f.column);
      clauses.push(`${col} >= ?`);
      params.push(serializeValueForTable(table, col, f.value));
    } else if (f.kind === "or") {
      const orParts = f.expr.split(",").map((part) => part.trim());
      const subClauses: string[] = [];
      for (const part of orParts) {
        const eqMatch = /^([a-zA-Z_][a-zA-Z0-9_]*)\.eq\.(.+)$/.exec(part);
        const nullMatch = /^([a-zA-Z_][a-zA-Z0-9_]*)\.is\.null$/.exec(part);
        if (nullMatch?.[1]) {
          subClauses.push(`${validateIdentifier(nullMatch[1])} is null`);
        } else if (eqMatch?.[1] && eqMatch[2] !== undefined) {
          const col = validateIdentifier(eqMatch[1]);
          subClauses.push(`${col} = ?`);
          params.push(serializeValueForTable(table, col, eqMatch[2]));
        }
      }
      if (subClauses.length > 0) {
        clauses.push(`(${subClauses.join(" or ")})`);
      }
    }
  }

  return {
    sql: clauses.length > 0 ? `where ${clauses.join(" and ")}` : "",
    params,
  };
}

class LocalQueryBuilder implements PromiseLike<QueryResult> {
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private selectCols = "*";
  private countExact = false;
  private headOnly = false;
  private returnRows = false;
  private payload: Record<string, unknown> | Record<string, unknown>[] | null =
    null;
  private conflictCols: string[] = [];
  private filters: FilterSpec[] = [];
  private orders: OrderSpec[] = [];
  private limitCount: number | null = null;
  private resultMode: "many" | "single" | "maybeSingle" = "many";

  constructor(private readonly table: string) {
    validateIdentifier(table);
  }

  select(
    columns = "*",
    options?: { count?: "exact"; head?: boolean }
  ): this {
    if (this.op === "select") {
      this.selectCols = columns;
      this.countExact = options?.count === "exact";
      this.headOnly = Boolean(options?.head);
    } else {
      this.returnRows = true;
    }
    return this;
  }

  insert(
    values: Record<string, unknown> | Record<string, unknown>[]
  ): this {
    this.op = "insert";
    this.payload = values;
    return this;
  }

  update(values: Record<string, unknown>): this {
    this.op = "update";
    this.payload = values;
    return this;
  }

  upsert(
    values: Record<string, unknown> | Record<string, unknown>[],
    options?: { onConflict?: string }
  ): this {
    this.op = "upsert";
    this.payload = values;
    this.conflictCols = (options?.onConflict ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return this;
  }

  delete(): this {
    this.op = "delete";
    return this;
  }

  eq(column: string, value: unknown): this {
    this.filters.push({ kind: "eq", column, value });
    return this;
  }

  neq(column: string, value: unknown): this {
    this.filters.push({ kind: "neq", column, value });
    return this;
  }

  in(column: string, values: unknown[]): this {
    this.filters.push({ kind: "in", column, values });
    return this;
  }

  not(column: string, operator: string, value: unknown): this {
    if (operator === "is" && value === null) {
      this.filters.push({ kind: "not_null", column });
    }
    return this;
  }

  gte(column: string, value: unknown): this {
    this.filters.push({ kind: "gte", column, value });
    return this;
  }

  or(expr: string): this {
    this.filters.push({ kind: "or", expr });
    return this;
  }

  order(
    column: string,
    options?: { ascending?: boolean; nullsFirst?: boolean }
  ): this {
    this.orders.push({
      column,
      ascending: options?.ascending !== false,
      nullsFirst: options?.nullsFirst,
    });
    return this;
  }

  limit(n: number): this {
    this.limitCount = n;
    return this;
  }

  single(): this {
    this.resultMode = "single";
    return this;
  }

  maybeSingle(): this {
    this.resultMode = "maybeSingle";
    return this;
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?:
      | ((value: QueryResult) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?:
      | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
      | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private async execute(): Promise<QueryResult> {
    try {
      const db = getLocalDatabase();
      const nowIso = new Date().toISOString();

      if (this.op === "select") {
        const where = buildWhereClause(this.table, this.filters);
        const orderClause =
          this.orders.length > 0
            ? `order by ${this.orders
                .map((o) => {
                  const col = validateIdentifier(o.column);
                  const dir = o.ascending ? "asc" : "desc";
                  if (o.nullsFirst === false) {
                    return `case when ${col} is null then 1 else 0 end, ${col} ${dir}`;
                  }
                  return `${col} ${dir}`;
                })
                .join(", ")}`
            : "";
        const limitClause =
          this.limitCount !== null ? `limit ${Math.max(0, this.limitCount)}` : "";

        let totalCount: number | null = null;
        if (this.countExact) {
          const cntRow = db
            .prepare(`select count(*) as cnt from ${this.table} ${where.sql}`)
            .get(...where.params) as { cnt: number };
          totalCount = cntRow.cnt;
        }

        if (this.headOnly) {
          return { data: null, error: null, count: totalCount };
        }

        const cols =
          this.selectCols.trim() === "*"
            ? "*"
            : this.selectCols
                .split(",")
                .map((c) => validateIdentifier(c.trim()))
                .join(", ");

        const rows = db
          .prepare(
            `select ${cols} from ${this.table} ${where.sql} ${orderClause} ${limitClause}`
          )
          .all(...where.params) as Record<string, unknown>[];

        const parsed = rows.map((r) => deserializeRow(this.table, r));
        if (this.resultMode === "single") {
          if (parsed.length === 0) {
            return {
              data: null,
              error: { message: "Row not found", code: "PGRST116" },
            };
          }
          return { data: parsed[0] ?? null, error: null, count: totalCount };
        }
        if (this.resultMode === "maybeSingle") {
          return { data: parsed[0] ?? null, error: null, count: totalCount };
        }
        return { data: parsed, error: null, count: totalCount };
      }

      if (this.op === "insert" || this.op === "upsert") {
        const rows = Array.isArray(this.payload)
          ? this.payload
          : this.payload
            ? [this.payload]
            : [];
        if (rows.length === 0) return { data: [], error: null };

        const insertedRows: Record<string, unknown>[] = [];
        for (const row of rows) {
          const normalized: Record<string, unknown> = { ...row };
          if (!normalized.id) normalized.id = crypto.randomUUID();
          if (
            this.table !== "team_members" &&
            this.table !== "event_teams" &&
            this.table !== "task_attachments" &&
            this.table !== "notifications" &&
            this.table !== "activity_logs" &&
            this.table !== "event_reports" &&
            this.table !== "event_templates" &&
            !normalized.updated_at
          ) {
            normalized.updated_at = nowIso;
          }
          if (!normalized.created_at && this.table !== "team_members" && this.table !== "event_teams") {
            normalized.created_at = nowIso;
          }
          if ((this.table === "team_members" || this.table === "club_members") && !normalized.joined_at) {
            normalized.joined_at = nowIso;
          }
          if (this.table === "event_teams" && !normalized.assigned_at) {
            normalized.assigned_at = nowIso;
          }

          const cols = Object.keys(normalized).map(validateIdentifier);
          const vals = cols.map((c) =>
            serializeValueForTable(this.table, c, normalized[c])
          );
          const placeholders = cols.map(() => "?").join(", ");

          let sql = `insert into ${this.table} (${cols.join(", ")}) values (${placeholders})`;
          if (this.op === "upsert" && this.conflictCols.length > 0) {
            const conflictList = this.conflictCols
              .map(validateIdentifier)
              .join(", ");
            const updates = cols
              .filter((c) => c !== "id" && !this.conflictCols.includes(c))
              .map((c) => `${c} = excluded.${c}`);
            sql +=
              updates.length > 0
                ? ` on conflict (${conflictList}) do update set ${updates.join(", ")}`
                : ` on conflict (${conflictList}) do nothing`;
          }

          db.prepare(sql).run(...vals);
          insertedRows.push(normalized);
        }

        if (this.returnRows) {
          if (this.resultMode === "single" || this.resultMode === "maybeSingle") {
            return { data: insertedRows[0] ?? null, error: null };
          }
          return { data: insertedRows, error: null };
        }
        return { data: null, error: null };
      }

      if (this.op === "update") {
        const patch: Record<string, unknown> = { ...(this.payload ?? {}) };
        if (
          this.table !== "team_members" &&
          this.table !== "event_teams" &&
          this.table !== "task_attachments" &&
          this.table !== "notifications" &&
          this.table !== "activity_logs" &&
          this.table !== "event_reports" &&
          this.table !== "event_templates"
        ) {
          patch.updated_at = nowIso;
        }
        const cols = Object.keys(patch).map(validateIdentifier);
        const setVals = cols.map((c) =>
          serializeValueForTable(this.table, c, patch[c])
        );
        const setSql = cols.map((c) => `${c} = ?`).join(", ");
        const where = buildWhereClause(this.table, this.filters);

        db.prepare(`update ${this.table} set ${setSql} ${where.sql}`).run(
          ...setVals,
          ...where.params
        );
        return { data: null, error: null };
      }

      // delete
      const where = buildWhereClause(this.table, this.filters);
      db.prepare(`delete from ${this.table} ${where.sql}`).run(...where.params);
      return { data: null, error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Database error";
      const code = message.includes("UNIQUE constraint failed") ? "23505" : undefined;
      return { data: null, error: { message, code } };
    }
  }
}

async function getCurrentLocalUserId(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
    return verifyLocalSessionToken(token);
  } catch {
    return null;
  }
}

async function setLocalSessionCookie(userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(LOCAL_SESSION_COOKIE, createLocalSessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

async function clearLocalSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(LOCAL_SESSION_COOKIE);
}

/**
 * Create a local SQLite-backed adapter matching the SupabaseClient surface used by Club Desk.
 */
export function createLocalDbClient(): SupabaseClient<Database> {
  const client = {
    from(table: string) {
      return new LocalQueryBuilder(table);
    },

    async rpc(fnName: string, args: Record<string, unknown> = {}) {
      try {
        const db = getLocalDatabase();
        const userId = await getCurrentLocalUserId();
        if (!userId) {
          return { data: null, error: { message: "Authentication required" } };
        }

        const nowIso = new Date().toISOString();

        if (fnName === "create_club_workspace") {
          const isTeamLead = db
            .prepare(
              "select 1 from club_members where user_id = ? and status = 'active' and role = 'team_lead' limit 1"
            )
            .get(userId);
          if (!isTeamLead) {
            return {
              data: null,
              error: { message: "Only Team Leaders can add a new club." },
            };
          }

          const name = String(args.p_name ?? "").trim();
          if (name.length < 2) {
            return {
              data: null,
              error: { message: "Club name must be at least 2 characters" },
            };
          }
          const baseSlug =
            name
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-+|-+$/g, "") || "club";
          const slug = `${baseSlug}-${crypto.randomBytes(3).toString("hex")}`;
          const clubId = crypto.randomUUID();
          const memberId = crypto.randomUUID();

          db.prepare(
            "insert into clubs (id, name, slug, tagline, institution_name, term_label, created_by, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)"
          ).run(
            clubId,
            name,
            slug,
            String(
              args.p_tagline || "One Platform. Every Club. Everything Organized."
            ),
            args.p_institution_name ? String(args.p_institution_name) : null,
            String(args.p_term_label || "Academic Year 2026-27"),
            userId,
            nowIso,
            nowIso
          );

          db.prepare(
            "insert into club_members (id, club_id, user_id, role, status, title, joined_at, created_at, updated_at) values (?, ?, ?, 'team_lead', 'active', 'Team Leader', ?, ?, ?)"
          ).run(memberId, clubId, userId, nowIso, nowIso, nowIso);

          db.prepare(
            "insert into activity_logs (id, club_id, actor_id, action, entity_type, entity_id, summary, metadata, created_at) values (?, ?, ?, 'club.created', 'club', ?, ?, '{}', ?)"
          ).run(
            crypto.randomUUID(),
            clubId,
            memberId,
            clubId,
            `Created club workspace "${name}"`,
            nowIso
          );

          return { data: clubId, error: null };
        }

        if (fnName === "add_club_member_by_email") {
          const clubId = String(args.p_club_id ?? "");
          const email = String(args.p_email ?? "").trim().toLowerCase();
          const role = String(args.p_role ?? "member");
          const title = args.p_title ? String(args.p_title).trim() : null;

          const caller = db
            .prepare(
              "select id, role from club_members where club_id = ? and user_id = ? and status = 'active'"
            )
            .get(clubId, userId) as { id: string; role: string } | undefined;

          if (!caller || (caller.role !== "admin" && caller.role !== "team_lead")) {
            return {
              data: null,
              error: { message: "Only club admins or team leaders can add members" },
            };
          }

          const targetProfile = db
            .prepare(
              "select id, full_name from profiles where lower(email) = ?"
            )
            .get(email) as { id: string; full_name: string } | undefined;

          if (!targetProfile) {
            return {
              data: null,
              error: {
                message: `No registered Club Desk user found with email "${email}". Ask them to register first.`,
              },
            };
          }

          const memberId = crypto.randomUUID();
          db.prepare(
            `insert into club_members (id, club_id, user_id, role, status, title, invited_by, joined_at, created_at, updated_at)
             values (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)
             on conflict (club_id, user_id) do update set
               status = 'active',
               role = excluded.role,
               title = coalesce(excluded.title, club_members.title),
               updated_at = excluded.updated_at`
          ).run(
            memberId,
            clubId,
            targetProfile.id,
            role,
            title,
            userId,
            nowIso,
            nowIso,
            nowIso
          );

          db.prepare(
            "insert into activity_logs (id, club_id, actor_id, action, entity_type, entity_id, summary, metadata, created_at) values (?, ?, ?, 'member.added', 'club_member', ?, ?, '{}', ?)"
          ).run(
            crypto.randomUUID(),
            clubId,
            caller.id,
            memberId,
            `Added ${targetProfile.full_name || email} as ${role}`,
            nowIso
          );

          return { data: memberId, error: null };
        }

        return { data: null, error: { message: `Unknown RPC: ${fnName}` } };
      } catch (err) {
        return {
          data: null,
          error: {
            message: err instanceof Error ? err.message : "RPC failed",
          },
        };
      }
    },

    auth: {
      async getUser() {
        const db = getLocalDatabase();
        const userId = await getCurrentLocalUserId();
        if (!userId) return { data: { user: null }, error: null };

        const userRow = db
          .prepare("select id, email, full_name, created_at from auth_users where id = ?")
          .get(userId) as
          | { id: string; email: string; full_name: string; created_at: string }
          | undefined;

        if (!userRow) return { data: { user: null }, error: null };

        return {
          data: {
            user: {
              id: userRow.id,
              email: userRow.email,
              app_metadata: {},
              user_metadata: { full_name: userRow.full_name },
              aud: "authenticated",
              created_at: userRow.created_at,
            },
          },
          error: null,
        };
      },

      async signInWithPassword({
        email,
        password,
      }: {
        email: string;
        password: string;
      }) {
        const db = getLocalDatabase();
        const cleanEmail = email.trim().toLowerCase();
        const userRow = db
          .prepare(
            "select id, email, password_hash, full_name, created_at from auth_users where lower(email) = ?"
          )
          .get(cleanEmail) as
          | {
              id: string;
              email: string;
              password_hash: string;
              full_name: string;
              created_at: string;
            }
          | undefined;

        if (!userRow || !verifyPasswordSync(password, userRow.password_hash)) {
          return {
            data: { user: null, session: null },
            error: { message: "Invalid login credentials." },
          };
        }

        await setLocalSessionCookie(userRow.id);
        return {
          data: {
            user: { id: userRow.id, email: userRow.email },
            session: { user: { id: userRow.id, email: userRow.email } },
          },
          error: null,
        };
      },

      async signUp({
        email,
        password,
        options,
      }: {
        email: string;
        password: string;
        options?: { data?: { full_name?: string } };
      }) {
        const db = getLocalDatabase();
        const cleanEmail = email.trim().toLowerCase();
        const existing = db
          .prepare("select id from auth_users where lower(email) = ?")
          .get(cleanEmail);
        if (existing) {
          return {
            data: { user: null, session: null },
            error: { message: "An account with this email already exists." },
          };
        }

        const userId = crypto.randomUUID();
        const fullName =
          options?.data?.full_name?.trim() || cleanEmail.split("@")[0] || "Member";
        const nowIso = new Date().toISOString();
        const passwordHash = hashLocalPassword(password);

        db.prepare(
          "insert into auth_users (id, email, password_hash, full_name, created_at) values (?, ?, ?, ?, ?)"
        ).run(userId, cleanEmail, passwordHash, fullName, nowIso);

        db.prepare(
          "insert into profiles (id, full_name, email, created_at, updated_at) values (?, ?, ?, ?, ?)"
        ).run(userId, fullName, cleanEmail, nowIso, nowIso);

        await setLocalSessionCookie(userId);
        return {
          data: {
            user: { id: userId, email: cleanEmail },
            session: { user: { id: userId, email: cleanEmail } },
          },
          error: null,
        };
      },

      async signOut() {
        await clearLocalSessionCookie();
        return { error: null };
      },

      async updateUser({ password }: { password?: string }) {
        const userId = await getCurrentLocalUserId();
        if (!userId) return { data: { user: null }, error: { message: "Not authenticated" } };
        if (password) {
          const db = getLocalDatabase();
          db.prepare("update auth_users set password_hash = ? where id = ?").run(
            hashLocalPassword(password),
            userId
          );
        }
        return { data: { user: { id: userId } }, error: null };
      },

      async resetPasswordForEmail() {
        return { data: {}, error: null };
      },

      async exchangeCodeForSession() {
        return { data: { session: null }, error: { message: "Local DB mode does not use OAuth codes." } };
      },
    },

    storage: {
      from(bucket: string) {
        return {
          async upload(storagePath: string, file: File) {
            try {
              const safePath = storagePath.replace(/\.\./g, "_");
              const uploadRoot =
                process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME
                  ? path.join(os.tmpdir(), "club-desk-data", "uploads")
                  : path.join(process.cwd(), "data", "uploads");
              const dest = path.join(uploadRoot, bucket, safePath);
              fs.mkdirSync(path.dirname(dest), { recursive: true });
              const buffer = Buffer.from(await file.arrayBuffer());
              fs.writeFileSync(dest, buffer);
              return { data: { path: safePath }, error: null };
            } catch (err) {
              return {
                data: null,
                error: {
                  message: err instanceof Error ? err.message : "Local upload failed",
                },
              };
            }
          },
        };
      },
    },
  };

  return client as unknown as SupabaseClient<Database>;
}
