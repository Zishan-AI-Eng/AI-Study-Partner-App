import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";

export const SESSION_COOKIE_NAME = "studyai_session";
export const DEMO_EMAIL = "demo@studyai.app";
export const DEMO_PASSWORD = "demo1234";
export const DEMO_USER_ID = "user-demo-studyai";

const SESSION_DURATION_SHORT = 60 * 60 * 24;
const SESSION_DURATION_LONG = 60 * 60 * 24 * 30;

function getAuthSecret(): string {
  return process.env.AUTH_SECRET || "studyai-local-dev-secret-change-in-production";
}

/**
 * Hashes a plain-text password with a random 16-byte salt using scrypt.
 */
export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return { hash, salt };
}

/**
 * Verifies a plain-text password against a stored scrypt hash and salt in constant time.
 */
export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  if (!password || !storedHash || !salt) return false;
  try {
    const derived = scryptSync(password, salt, 64);
    const expected = Buffer.from(storedHash, "hex");
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export type SessionClaims = {
  userId: string;
  email?: string;
  name?: string;
};

/**
 * Creates an HMAC-SHA256 signed session token containing userId (and optional identity claims) and expiration.
 */
export function createSessionToken(
  userId: string,
  maxAgeSeconds = SESSION_DURATION_SHORT,
  identity?: { email?: string; name?: string },
): string {
  const exp = Math.floor(Date.now() / 1000) + maxAgeSeconds;
  const payloadObj: Record<string, unknown> = { userId, exp };
  if (identity?.email) payloadObj.email = identity.email;
  if (identity?.name) payloadObj.name = identity.name;

  const payload = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sig = createHmac("sha256", getAuthSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token and returns the claims if valid and unexpired.
 */
export function verifySessionToken(token: string | undefined | null): SessionClaims | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = createHmac("sha256", getAuthSecret()).update(payload).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      userId?: string;
      email?: string;
      name?: string;
      exp?: number;
    };
    if (!parsed.userId || typeof parsed.exp !== "number") return null;
    if (parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return {
      userId: parsed.userId,
      email: typeof parsed.email === "string" ? parsed.email : undefined,
      name: typeof parsed.name === "string" ? parsed.name : undefined,
    };
  } catch {
    return null;
  }
}

async function isHttpsConnection(): Promise<boolean> {
  try {
    const hdrs = await headers();
    const forwardedProto = hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    if (forwardedProto) return forwardedProto === "https";
    const origin = hdrs.get("origin") ?? hdrs.get("referer") ?? "";
    if (origin.startsWith("https://")) return true;
    return false;
  } catch {
    return false;
  }
}

export async function setSessionCookie(
  userId: string,
  rememberMe = false,
  identity?: { email?: string; name?: string },
): Promise<void> {
  const maxAge = rememberMe ? SESSION_DURATION_LONG : SESSION_DURATION_SHORT;
  const token = createSessionToken(userId, maxAge, identity);
  const cookieStore = await cookies();
  const secure = await isHttpsConnection();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
    maxAge,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionClaims(): Promise<SessionClaims | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function getSessionUserId(): Promise<string | null> {
  return (await getSessionClaims())?.userId ?? null;
}
