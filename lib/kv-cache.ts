// Shared result cache.
//
// On Vercel, the previous in-process Map cache was per-instance and ephemeral:
// under load each concurrent function instance had its own heap, so a report
// cached on instance A was a full miss on instance B, collapsing the hit rate
// toward ~1/N and fanning every miss out into 3–34 live WCL calls.
//
// This module uses Upstash Redis (provisioned via the Vercel Marketplace) when
// its env vars are present, giving a single cache shared across all instances
// and regions. When the vars are absent (local dev, or before provisioning) it
// transparently falls back to the same per-instance Map as before — so behavior
// is unchanged until the integration is added, and a Redis outage degrades to
// the in-memory cache rather than failing the request.
//
// Supports both the Vercel KV (`KV_REST_API_*`) and native Upstash
// (`UPSTASH_REDIS_REST_*`) env var names the Marketplace integration injects.

const REDIS_URL =
  process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "";
const REDIS_TOKEN =
  process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";

/** True when a shared Redis cache is configured. Exposed for diagnostics/logging. */
export const usingSharedCache = Boolean(REDIS_URL && REDIS_TOKEN);

// ─── Per-instance fallback (also the safety net if Redis errors) ─────
const MEM_MAX_SIZE = 200;
const mem = new Map<string, { value: unknown; expiresAt: number }>();

function memGet<T>(key: string): T | null {
  const entry = mem.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    mem.delete(key);
    return null;
  }
  return entry.value as T;
}

function memSet(key: string, value: unknown, ttlMs: number): void {
  if (mem.size >= MEM_MAX_SIZE) {
    const oldest = mem.keys().next().value;
    if (oldest !== undefined) mem.delete(oldest);
  }
  mem.set(key, { value, expiresAt: Date.now() + ttlMs });
}

// ─── Upstash Redis REST (command-as-JSON-array form) ─────────────────

// A cache slower than this is not worth waiting for.
const REDIS_TIMEOUT_MS = 3_000;

async function redisCmd(command: (string | number)[]): Promise<{ result: unknown }> {
  const res = await fetch(REDIS_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
  });
  // The body names the cause, such as "max requests limit exceeded".
  if (!res.ok) throw new Error(`Redis ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

/** Get a JSON-serializable value. Returns null on miss, expiry, or any error. */
export async function cacheGet<T>(key: string): Promise<T | null> {
  if (usingSharedCache) {
    try {
      const { result } = await redisCmd(["GET", key]);
      return typeof result === "string" ? (JSON.parse(result) as T) : null;
    } catch (err) {
      console.error(`[kv-cache] GET ${key} failed, using memory: ${(err as Error).message}`);
      return memGet<T>(key);
    }
  }
  return memGet<T>(key);
}

/** Set a JSON-serializable value with a TTL (milliseconds). Best-effort; never throws. */
export async function cacheSet(key: string, value: unknown, ttlMs: number): Promise<void> {
  const ttlSec = Math.max(1, Math.round(ttlMs / 1000));
  if (usingSharedCache) {
    try {
      await redisCmd(["SET", key, JSON.stringify(value), "EX", ttlSec]);
      return;
    } catch (err) {
      console.error(`[kv-cache] SET ${key} failed, using memory: ${(err as Error).message}`);
      memSet(key, value, ttlMs);
      return;
    }
  }
  memSet(key, value, ttlMs);
}

/** Delete a key from the shared cache (and the memory fallback). Best-effort. */
export async function cacheDelete(key: string): Promise<void> {
  if (usingSharedCache) {
    try {
      await redisCmd(["DEL", key]);
      return;
    } catch (err) {
      console.error(`[kv-cache] DEL ${key} failed, using memory: ${(err as Error).message}`);
    }
  }
  mem.delete(key);
}

// ─── Shared counters ─────────────────────────────────────────────────

// One command, so a counter can't be left without an expiry.
const ADD_SCRIPT =
  'local total = redis.call("INCRBY", KEYS[1], ARGV[1]) redis.call("EXPIRE", KEYS[1], ARGV[2]) return total';

/**
 * Adds `by` to a counter every server shares and returns its new total. The
 * counter is gone `ttlMs` after it was last added to. Null without Redis, or
 * when Redis can't answer: then there is no shared count to go by.
 */
export async function cacheAdd(key: string, by: number, ttlMs: number): Promise<number | null> {
  if (!usingSharedCache) return null;
  try {
    const ttlSec = Math.max(1, Math.round(ttlMs / 1000));
    const { result } = await redisCmd(["EVAL", ADD_SCRIPT, 1, key, by, ttlSec]);
    return typeof result === "number" ? result : null;
  } catch (err) {
    console.error(`[kv-cache] cacheAdd failed: ${(err as Error).message}`);
    return null;
  }
}

// ─── Single-flight locks (cache-stampede protection) ────────────────
// A short-lived Redis lock so that when many requests miss the cache for the
// same key at once, only the lock holder fans out to WCL; the rest wait for the
// cache to fill (see cachedApiHandler). Only meaningful with shared Redis — a
// per-instance lock can't coordinate across serverless instances — so these
// no-op without it. The EX TTL is the safety net: if the holder's instance dies
// mid-computation the lock auto-expires instead of wedging the key forever.
const LOCK_TTL_SEC = 20;

/**
 * Try to acquire the lock for `key`.
 *
 * "held" means another request is computing this key, so waiting for the cache
 * to fill pays off. "unavailable" means Redis could not answer: nobody is
 * known to be computing and the cache will not fill, so callers must not wait.
 */
export async function cacheLock(key: string): Promise<"acquired" | "held" | "unavailable"> {
  if (!usingSharedCache) return "unavailable";
  try {
    const { result } = await redisCmd([
      "SET",
      `lock:${key}`,
      "1",
      "NX",
      "EX",
      LOCK_TTL_SEC,
    ]);
    // SET ... NX returns "OK" when the key was set, null when it already exists.
    return result === "OK" ? "acquired" : "held";
  } catch (err) {
    console.error(`[kv-cache] cacheLock ${key} failed: ${(err as Error).message}`);
    return "unavailable";
  }
}

/** Release a lock acquired via cacheLock. Best-effort; the TTL backstops it. */
export async function cacheUnlock(key: string): Promise<void> {
  if (!usingSharedCache) return;
  try {
    await redisCmd(["DEL", `lock:${key}`]);
  } catch (err) {
    console.error(`[kv-cache] cacheUnlock ${key} failed: ${(err as Error).message}`);
  }
}

// ─── Discord auto-post dedup (permanent, fail-closed) ────────────────
// Same atomic SET NX primitive as cacheLock, but adapted for a permanent
// "posted once, ever" marker rather than a short-lived lock — no EX ttl.
//
// The catch branch deliberately diverges from cacheLock's: cacheLock reports
// "unavailable" on error, meaning "compute anyway" (fail-open, correct for a
// cache). Here false means "treat as already
// claimed, do not post" (fail-closed). The bias is chosen on purpose: a
// Redis blip that costs one missed announcement is recoverable; one that
// reposts the homepage demo report on every page view is not.

/** Claim `pf:discord_posted:{code}` exactly once, ever. True only the first time. */
export async function markAnnouncedOnce(code: string): Promise<boolean> {
  if (!usingSharedCache) return false;
  try {
    const { result } = await redisCmd(["SET", `pf:discord_posted:${code}`, "1", "NX"]);
    return result === "OK";
  } catch (err) {
    console.error(`[kv-cache] markAnnouncedOnce ${code} failed: ${(err as Error).message}`);
    return false;
  }
}

// ─── Recently-indexed reports (feeds the sitemap) ────────────────────
// A sorted set of report codes scored by last-seen timestamp, written each
// time a public report is server-rendered. Only active when shared Redis is
// configured; without it the sitemap simply omits report URLs (local dev).
const RECENT_REPORTS_KEY = "pf:recent_reports";

/** Record a public report as recently rendered. Best-effort; never throws. */
export async function recordRecentReport(code: string, ts: number): Promise<void> {
  if (!usingSharedCache) return;
  try {
    await redisCmd(["ZADD", RECENT_REPORTS_KEY, ts, code]);
  } catch (err) {
    console.error(`[kv-cache] recordRecentReport ${code} failed: ${(err as Error).message}`);
  }
}

/** Take a report back out of that set. Best-effort; never throws. */
export async function forgetRecentReport(code: string): Promise<void> {
  if (!usingSharedCache) return;
  try {
    await redisCmd(["ZREM", RECENT_REPORTS_KEY, code]);
  } catch (err) {
    console.error(`[kv-cache] forgetRecentReport ${code} failed: ${(err as Error).message}`);
  }
}

/**
 * Most-recently-rendered public report codes, newest first. Null when Redis
 * could not answer, which is not the same as having no reports. Static pages
 * must call this through `hourly` (lib/hourly.ts).
 */
export async function getRecentReports(
  limit: number,
): Promise<{ code: string; ts: number }[] | null> {
  if (!usingSharedCache) return [];
  try {
    const { result } = await redisCmd([
      "ZREVRANGE",
      RECENT_REPORTS_KEY,
      0,
      limit - 1,
      "WITHSCORES",
    ]);
    if (!Array.isArray(result)) throw new Error("Redis did not return a list");
    const out: { code: string; ts: number }[] = [];
    for (let i = 0; i < result.length; i += 2) {
      out.push({ code: String(result[i]), ts: Number(result[i + 1]) });
    }
    return out;
  } catch (err) {
    console.error(`[kv-cache] getRecentReports failed: ${(err as Error).message}`);
    return null;
  }
}
