import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";
import { MEMBER_COOKIE, type MemberState } from "./member-cookie";
import { supporterConfig } from "./supporter-config";

// Who is signed in. There is no database: Discord says who someone is and
// whether they hold the supporter role, and a signed cookie remembers it.

export const SESSION_COOKIE = "pf_session";
// Only our API reads it. The site passes /ingest on to PostHog, cookies and
// all, so a cookie for the whole site would go there too.
const SESSION_PATH = "/api";
const DAY_MS = 24 * 60 * 60 * 1000;
const SESSION_MS = 30 * DAY_MS;
// How long the role counts after Discord last confirmed it. Someone who stops
// paying keeps the perks for up to this long. Someone who comes back within it
// is a supporter from the first request.
const SUPPORTER_MS = 7 * DAY_MS;

export interface Session {
  /** Their Discord user id. */
  id: string;
  name: string;
  /** Epoch ms. Zero for someone without the role. */
  supporterUntil: number;
  /** When Discord was last asked about the role, epoch ms. */
  checkedAt: number;
  expiresAt: number;
}

export function newSession(user: { id: string; name: string }, supporter: boolean, now = Date.now()): Session {
  return {
    id: user.id,
    name: user.name,
    supporterUntil: supporter ? now + SUPPORTER_MS : 0,
    checkedAt: now,
    expiresAt: now + SESSION_MS,
  };
}

function sign(payload: string, clientSecret: string): Buffer {
  return createHmac("sha256", `parseforge-session:${clientSecret}`).update(payload).digest();
}

/** The cookie's value. Null while there is nothing to sign in to. */
export function sealSession(session: Session): string | null {
  const config = supporterConfig();
  if (!config) return null;
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload, config.clientSecret).toString("base64url")}`;
}

/** The session in a sealed value. Null if we didn't sign it or it has run out. */
export function openSession(sealed: string | undefined, now = Date.now()): Session | null {
  const config = supporterConfig();
  if (!config || !sealed) return null;

  const [payload, signature, ...rest] = sealed.split(".");
  if (!payload || !signature || rest.length > 0) return null;
  const given = Buffer.from(signature, "base64url");
  const expected = sign(payload, config.clientSecret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Session;
  return session.expiresAt > now ? session : null;
}

function cookieValue(headers: Headers, name: string): string | undefined {
  const pairs = headers.get("cookie")?.split(/;\s*/) ?? [];
  return pairs.find((pair) => pair.startsWith(`${name}=`))?.slice(name.length + 1);
}

export function readSession(headers: Headers): Session | null {
  return openSession(cookieValue(headers, SESSION_COOKIE));
}

export function isSupporter(session: Session, now = Date.now()): boolean {
  return session.supporterUntil > now;
}

/** Puts the session on a response, with the note the page's own code can read. */
export function setSession(response: NextResponse, session: Session): void {
  const sealed = sealSession(session);
  if (!sealed) return;
  const shared = {
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: session.expiresAt,
  } as const;
  const state: MemberState = isSupporter(session) ? "supporter" : "member";
  response.cookies.set(SESSION_COOKIE, sealed, { ...shared, path: SESSION_PATH, httpOnly: true });
  response.cookies.set(MEMBER_COOKIE, state, { ...shared, path: "/" });
}

export function clearSession(response: NextResponse): void {
  response.cookies.delete({ name: SESSION_COOKIE, path: SESSION_PATH });
  response.cookies.delete({ name: MEMBER_COOKIE, path: "/" });
}
