import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const LOCAL_SESSION_COOKIE = "club_desk_local_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

let cachedSecret: string | null = null;

function getSessionSecret(): string {
  const envSecret = process.env.CLUB_DESK_LOCAL_SECRET?.trim();
  if (envSecret) return envSecret;
  if (cachedSecret) return cachedSecret;

  const baseDir =
    process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME
      ? path.join(os.tmpdir(), "club-desk-data")
      : path.join(process.cwd(), "data");
  const secretPath = path.join(baseDir, ".local-secret");
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, "utf8").trim();
      if (existing.length >= 32) {
        cachedSecret = existing;
        return existing;
      }
    }
    fs.mkdirSync(path.dirname(secretPath), { recursive: true });
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(secretPath, generated, "utf8");
    cachedSecret = generated;
    return generated;
  } catch {
    cachedSecret = "club-desk-ephemeral-dev-secret-change-in-prod";
    return cachedSecret;
  }
}

export function createLocalSessionToken(userId: string): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ sub: userId, exp })).toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyLocalSessionToken(
  token: string | undefined | null
): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { sub?: string; exp?: number };
    if (!parsed.sub || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed.sub;
  } catch {
    return null;
  }
}
