import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { RATE_LIMITS, RATE_LIMIT_WINDOW, SUPPORTER_RATE_MULTIPLIER } from "./constants";
import { logEvent } from "./observability";
import { isSupporter, readSession } from "./session";

// Per-IP sliding-window rate limiting for the API routes, backed by the same
// Upstash Redis the result cache uses.
//
// Env resolution mirrors lib/kv-cache.ts EXACTLY — Vercel KV (`KV_REST_API_*`)
// or native Upstash (`UPSTASH_REDIS_REST_*`) — so both features light up from
// the same credentials the Marketplace integration injects. When Redis is not
// configured (local dev, or before provisioning) rate limiting is a no-op that
// always allows, the same graceful-degradation contract as the cache. A Redis
// error at request time also fails OPEN (allow), so a transient Redis blip can
// never take the whole site down.

const REDIS_URL =
  process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "";
const REDIS_TOKEN =
  process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";

/** True when a shared Redis is configured — mirrors kv-cache's `usingSharedCache`. */
const enabled = Boolean(REDIS_URL && REDIS_TOKEN);

// Construct the client manually rather than Redis.fromEnv(): fromEnv() only
// reads the UPSTASH_* names and would miss the KV_REST_API_* names the Vercel
// Marketplace integration injects.
const redis = enabled ? new Redis({ url: REDIS_URL, token: REDIS_TOKEN }) : null;

// One limiter per bucket, created lazily and reused across requests on the same
// instance (each holds its own sliding window).
const limiters = new Map<string, Ratelimit>();

/** A supporter's bucket is counted apart, and holds more. */
function limiterFor(bucket: string, supporter = false): Ratelimit {
  const name = supporter ? `${bucket}:supporter` : bucket;
  let limiter = limiters.get(name);
  if (!limiter) {
    const base = RATE_LIMITS[bucket] ?? 30; // conservative default for unknown buckets
    const limit = supporter ? base * SUPPORTER_RATE_MULTIPLIER : base;
    limiter = new Ratelimit({
      redis: redis!,
      limiter: Ratelimit.slidingWindow(limit, RATE_LIMIT_WINDOW),
      prefix: `rl:${name}`,
    });
    limiters.set(name, limiter);
  }
  return limiter;
}

/** The address a request came from: the first x-forwarded-for entry. */
export function clientAddress(headers: Headers): string | null {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
}

/** Client identity for rate limiting: the address, else "anon". */
function clientKey(request: Request): string {
  return clientAddress(request.headers) ?? "anon";
}

/**
 * Rate-limit gate for an API route. Returns a 429 `NextResponse` (with a
 * `Retry-After` header) when the caller is over the limit for `bucket`, or
 * `null` when the request may proceed. Returns `null` (allows) when Redis is
 * not configured, and fails open on any Redis error.
 *
 * Call it as the first thing after body/param parsing in each route.
 */
export async function checkRateLimit(
  request: Request,
  bucket: string,
): Promise<NextResponse | null> {
  if (!enabled || !redis) return null;

  try {
    const session = readSession(request.headers);
    const { success, reset } = await (session && isSupporter(session)
      ? limiterFor(bucket, true).limit(`discord:${session.id}`)
      : limiterFor(bucket).limit(clientKey(request)));
    if (success) return null;

    logEvent("rate_limited", { route: bucket });
    const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
    return NextResponse.json(
      { error: "Too many requests. Wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  } catch (err) {
    // Fail open: a rate-limiter outage must not break the API.
    console.error(
      `[rate-limit] ${bucket} check failed, allowing request: ${(err as Error).message}`,
    );
    return null;
  }
}

/**
 * Keyed rate-limit check — the same sliding-window limiter as
 * `checkRateLimit`, but keyed by a caller-supplied string (e.g. a Discord
 * member id, used only as an opaque rate-limit key — never logged) instead
 * of the request's client IP. Returns `true` when `key` is over the limit
 * for `bucket`; `false` when allowed, when Redis is not configured, or on
 * any Redis error (fails open, same contract as `checkRateLimit`).
 */
export async function isRateLimitedKey(bucket: string, key: string): Promise<boolean> {
  if (!enabled || !redis) return false;

  try {
    const { success } = await limiterFor(bucket).limit(key);
    if (success) return false;

    logEvent("rate_limited", { route: bucket });
    return true;
  } catch (err) {
    // Fail open: a rate-limiter outage must not break the caller.
    console.error(
      `[rate-limit] ${bucket} keyed check failed, allowing request: ${(err as Error).message}`,
    );
    return false;
  }
}

// ─── D-16: authenticated bot rate-limit lane ─────────────────────────
//
// The Discord bot calls /api/analyze, /api/raid-overview and
// /api/report/{code} from one shared Railway egress IP, which would
// otherwise force every server member's use through the same per-IP
// bucket (defeating the bot's own per-member design). This gives the
// bot's authenticated traffic its own buckets — per Discord member
// (bot-member) plus one ceiling for all bot traffic (bot-aggregate) —
// instead of the IP bucket. This is NEVER an unauthenticated bypass:
// an unset, empty, or short (<32 char) BOT_INTERNAL_API_KEY, or any
// header mismatch, falls straight through to the unchanged per-IP path
// via checkCallerRateLimit below. No path skips rate limiting.

/** Header carrying the bot's shared secret (D-16). Never logged or echoed. */
export const BOT_KEY_HEADER = "x-parseforge-bot-key";
/** Header carrying the calling Discord member's snowflake id (D-16). */
export const BOT_CALLER_HEADER = "x-discord-user-id";

const DISCORD_SNOWFLAKE_RE = /^\d{17,20}$/;

/**
 * True when `headers` carry a valid bot shared secret in `BOT_KEY_HEADER`.
 * Fails closed: returns false (never throws) when `BOT_INTERNAL_API_KEY` is
 * unset or shorter than 32 characters, when the header is missing, or when
 * the header's length differs from the secret's. Otherwise compares the two
 * UTF-8 buffers with `timingSafeEqual` so response timing can't leak the
 * secret byte-by-byte. On its own this only identifies the caller as the
 * bot — it is never treated as exempt from rate limiting.
 */
export function isAuthenticatedBotRequest(headers: Headers): boolean {
  try {
    const secret = process.env.BOT_INTERNAL_API_KEY ?? "";
    if (secret.length < 32) return false;

    const provided = headers.get(BOT_KEY_HEADER);
    if (!provided) return false;

    const secretBuf = Buffer.from(secret, "utf8");
    const providedBuf = Buffer.from(provided, "utf8");
    if (secretBuf.length !== providedBuf.length) return false;

    return timingSafeEqual(secretBuf, providedBuf);
  } catch {
    return false;
  }
}

/**
 * Rate-limit gate for the three bot-called routes. When the request is not
 * an authenticated bot request (see `isAuthenticatedBotRequest`), this is
 * exactly `checkRateLimit(request, bucket)` — the unchanged per-IP path.
 *
 * For an authenticated bot request, the caller id in `BOT_CALLER_HEADER`
 * must be a Discord snowflake (17-20 digits); anything else returns 400
 * without ever calling a limiter. Otherwise checks `bot-aggregate` (keyed
 * `discord-bot`, one ceiling across all bot traffic) and `bot-member`
 * (keyed `discord:{id}`, per Discord member); either being over its limit
 * returns the same 429 shape `checkRateLimit` returns. Header values and
 * the caller id are used only as limiter keys — never logged or echoed.
 */
export async function checkCallerRateLimit(
  request: Request,
  bucket: string,
): Promise<NextResponse | null> {
  if (!isAuthenticatedBotRequest(request.headers)) {
    return checkRateLimit(request, bucket);
  }

  const callerId = request.headers.get(BOT_CALLER_HEADER);
  if (!callerId || !DISCORD_SNOWFLAKE_RE.test(callerId)) {
    return NextResponse.json(
      { error: "Missing or invalid caller id." },
      { status: 400 },
    );
  }

  const [aggregateLimited, memberLimited] = await Promise.all([
    isRateLimitedKey("bot-aggregate", "discord-bot"),
    isRateLimitedKey("bot-member", `discord:${callerId}`),
  ]);

  if (aggregateLimited || memberLimited) {
    return NextResponse.json(
      { error: "Too many requests. Wait a moment and try again." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  return null;
}
