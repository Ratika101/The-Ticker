import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "ticker_session";

export interface SessionData {
  playerId: string | null;
  isAdmin: boolean;
}

function getSecret(): string {
  return (
    process.env.ADMIN_PASSWORD ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "local-dev-secret-change-me"
  );
}

export function hashPin(pin: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(`pin:${pin}`)
    .digest("hex");
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function encodeSession(data: SessionData): string {
  const payloadB64 = Buffer.from(JSON.stringify(data), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function decodeSession(token: string | undefined): SessionData {
  if (!token || !token.includes(".")) {
    return { playerId: null, isAdmin: false };
  }
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) {
    return { playerId: null, isAdmin: false };
  }
  const expected = signPayload(payloadB64);
  if (sig.length !== expected.length) {
    return { playerId: null, isAdmin: false };
  }
  if (
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    return { playerId: null, isAdmin: false };
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as SessionData;
    return {
      playerId: typeof parsed.playerId === "string" ? parsed.playerId : null,
      isAdmin: Boolean(parsed.isAdmin),
    };
  } catch {
    return { playerId: null, isAdmin: false };
  }
}

export async function getSession(): Promise<SessionData> {
  const cookieStore = await cookies();
  return decodeSession(cookieStore.get(SESSION_COOKIE)?.value);
}

export async function setSessionCookie(data: SessionData): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, encodeSession(data), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 45, // 45 days
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}
