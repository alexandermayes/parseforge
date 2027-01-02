import { WCL_API_URL, WCL_TOKEN_URL, TOKEN_EXPIRY_BUFFER } from "./constants";
import { logEvent } from "./observability";
import { cacheGet, cacheSet, cacheDelete } from "./kv-cache";
import { callerWait, laneWait, noteQuota, quotaWait, QUOTA_FIELDS } from "./quota";

// ─── Typed errors ────────────────────────────────────────────────────
// wclQuery throws WCLError so routes can map failures to clean, actionable
// messages + correct HTTP status instead of leaking raw WCL/GraphQL strings
// in a 500. `detail` is for server logs only — never send it to the client.

export type WCLErrorKind =
  | "not_found"
  | "private"
  | "archived"
  | "rate_limited"
  | "timeout"
  | "upstream";

const WCL_ERROR_INFO: Record<WCLErrorKind, { status: number; message: string }> = {
  not_found: {
    status: 404,
    message: "That report doesn't exist. Double-check the Warcraft Logs URL.",
  },
  private: {
    status: 403,
    message:
      "This log looks private. Open the report on Warcraft Logs, set its visibility to Public or Unlisted, then try again.",
  },
  archived: {
    status: 410,
    message: "Warcraft Logs has archived this log, so ParseForge can't read it. Try a newer one.",
  },
  rate_limited: {
    status: 429,
    message: "Warcraft Logs is limiting requests right now. Try again in a moment.",
  },
  timeout: {
    status: 504,
    message: "Warcraft Logs took too long to respond. Please try again.",
  },
  upstream: {
    status: 502,
    message: "Couldn't reach Warcraft Logs. Please try again shortly.",
  },
};

/**
 * For a caller that has had its share of the hour (lib/caller.ts). Worded
 * apart from Warcraft Logs' own limit, so the two can be counted apart.
 */
const OVER_SHARE_MESSAGE = "You've opened a lot of logs this hour. Try again once the hour is up.";

export class WCLError extends Error {
  readonly kind: WCLErrorKind;
  readonly status: number;
  readonly userMessage: string;
  /** Seconds until asking again can work, when Warcraft Logs says. */
  readonly retryAfter: number | null;
  constructor(kind: WCLErrorKind, detail?: string, retryAfter: number | null = null, userMessage?: string) {
    const info = WCL_ERROR_INFO[kind];
    super(detail ?? info.message);
    this.name = "WCLError";
    this.kind = kind;
    this.status = info.status;
    this.userMessage = userMessage ?? info.message;
    this.retryAfter = retryAfter;
  }
}

/** The error for an HTTP status Warcraft Logs refused with. */
function refusal(res: Response, detail: string): WCLError {
  if (res.status !== 429) return new WCLError("upstream", detail);
  const seconds = Number(res.headers.get("Retry-After"));
  return new WCLError("rate_limited", detail, Number.isInteger(seconds) && seconds > 0 ? seconds : quotaWait());
}

function classifyGraphQLError(message: string): WCLErrorKind {
  const m = message.toLowerCase();
  if (m.includes("does not exist") || m.includes("not found") || m.includes("no such report"))
    return "not_found";
  // Before "private": the archive message also says who can "access" the report.
  if (m.includes("archived")) return "archived";
  if (
    m.includes("permission") ||
    m.includes("private") ||
    m.includes("not authorized") ||
    m.includes("do not have") ||
    m.includes("access")
  )
    return "private";
  return "upstream";
}

// The WCL OAuth token is cached at two levels: module scope (fastest, per
// serverless instance) and shared Redis (so a cold instance reuses a token
// another instance already minted instead of spending a fresh token request —
// every mint counts against the same client). Without Redis, only the module
// cache is used, exactly as before.
const TOKEN_CACHE_KEY = "wcl:token";
const TOKEN_TIMEOUT_MS = 10_000;
interface CachedWclToken {
  token: string;
  expiresAt: number; // epoch seconds
}

let cachedToken: string | null = null;
let tokenExpiresAt = 0;

/** Drop the cached token from BOTH module scope and Redis (used on a 401). */
async function clearAccessToken(): Promise<void> {
  cachedToken = null;
  tokenExpiresAt = 0;
  await cacheDelete(TOKEN_CACHE_KEY);
}

async function getAccessToken(): Promise<string> {
  const now = Date.now() / 1000;

  // 1. Module scope — fastest, no network.
  if (cachedToken && tokenExpiresAt > now + TOKEN_EXPIRY_BUFFER) {
    return cachedToken;
  }

  // 2. Shared Redis — reuse a token another instance already minted if valid.
  const shared = await cacheGet<CachedWclToken>(TOKEN_CACHE_KEY);
  if (shared && shared.expiresAt > now + TOKEN_EXPIRY_BUFFER) {
    cachedToken = shared.token;
    tokenExpiresAt = shared.expiresAt;
    return shared.token;
  }

  // 3. Mint a fresh token from WCL and write it back to both layers.
  const clientId = process.env.WCL_CLIENT_ID;
  const clientSecret = process.env.WCL_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new WCLError(
      "upstream",
      "Missing WCL_CLIENT_ID or WCL_CLIENT_SECRET in environment variables. " +
        "Register at https://www.warcraftlogs.com/api/clients"
    );
  }

  const res = await fetch(WCL_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
  }).catch((err: unknown) => {
    const timedOut = err instanceof DOMException && err.name === "TimeoutError";
    throw new WCLError(timedOut ? "timeout" : "upstream", `WCL OAuth token request: ${err}`);
  });

  if (!res.ok) {
    const text = await res.text();
    throw refusal(res, `WCL OAuth token request failed (${res.status}): ${text}`);
  }

  const data = await res.json();
  const token: string = data.access_token;
  cachedToken = token;
  tokenExpiresAt = now + data.expires_in;

  // Cache in Redis just short of expiry (minus the refresh buffer) so it's never
  // served stale. Best-effort — cacheSet never throws.
  const ttlMs = Math.max(0, data.expires_in - TOKEN_EXPIRY_BUFFER) * 1000;
  if (ttlMs > 0) {
    await cacheSet(
      TOKEN_CACHE_KEY,
      { token, expiresAt: tokenExpiresAt } satisfies CachedWclToken,
      ttlMs,
    );
  }

  return token;
}

const MAX_RETRIES = 3;
const RETRY_BACKOFF_MS = [1000, 2000, 4000];
const REQUEST_TIMEOUT_MS = 30_000;
const QUERY_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const QUERY_CACHE_MAX_SIZE = 500;

// Not 429: the points come back on the hour, so asking again seconds later only
// keeps the visitor waiting for the same answer.
function isRetryable(status: number): boolean {
  return status >= 500;
}

// Query-level cache: deduplicates identical WCL queries across routes
const queryCache = new Map<string, { data: unknown; expiresAt: number }>();

function queryCacheKey(query: string, variables: Record<string, unknown>, apiUrl: string): string {
  // The full text, not a short hash of it: two queries that collide would hand
  // one player's data to another. The same guild query means a different guild
  // on another site, so a site other than the default is part of the key.
  const site = apiUrl === WCL_API_URL ? "" : apiUrl;
  return site + query + JSON.stringify(variables);
}

function getQueryCache<T>(key: string): T | undefined {
  const entry = queryCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    queryCache.delete(key);
    return undefined;
  }
  return entry.data as T;
}

function setQueryCache(key: string, data: unknown): void {
  // Evict oldest entries if at capacity
  if (queryCache.size >= QUERY_CACHE_MAX_SIZE) {
    const firstKey = queryCache.keys().next().value;
    if (firstKey !== undefined) queryCache.delete(firstKey);
  }
  queryCache.set(key, { data, expiresAt: Date.now() + QUERY_CACHE_TTL_MS });
}

// Queries on their way right now, so that asking for the same thing twice at
// once spends the points once.
const inFlight = new Map<string, Promise<unknown>>();

/** The query, also asking how much of the hour's quota is spent. */
function withQuota(query: string): string {
  return query.replace(/\}\s*$/, `  ${QUOTA_FIELDS}\n}`);
}

/**
 * `apiUrl` picks the Warcraft Logs site. Reports open on the default one
 * whatever game they come from, but a guild or a character is found only on
 * the site its realm belongs to: see `lib/guild.ts`.
 */
export async function wclQuery<T>(
  query: string,
  variables: Record<string, unknown> = {},
  apiUrl: string = WCL_API_URL,
): Promise<T> {
  // Check query-level cache first
  const cacheKey = queryCacheKey(query, variables, apiUrl);
  const cached = getQueryCache<T>(cacheKey);
  if (cached !== undefined) return cached;

  let request = inFlight.get(cacheKey) as Promise<T> | undefined;
  if (!request) {
    // Only for a query that would spend points. A refusal is this caller's
    // alone: the next one to ask may be in a lane that can still go ahead.
    const wait = laneWait();
    if (wait !== null) throw new WCLError("rate_limited", "this lane may not spend points now", wait);
    const share = callerWait();
    if (share !== null) {
      throw new WCLError("rate_limited", "this caller has had its share of the hour", share, OVER_SHARE_MESSAGE);
    }

    request = sendQuery<T>(query, variables, apiUrl, cacheKey).finally(() => inFlight.delete(cacheKey));
    inFlight.set(cacheKey, request);
  }
  return request;
}

async function sendQuery<T>(
  query: string,
  variables: Record<string, unknown>,
  apiUrl: string,
  cacheKey: string,
): Promise<T> {
  const body = JSON.stringify({ query: withQuota(query), variables });
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const token = await getAccessToken();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      // 401 = token expired between cache check and use — clear BOTH the module
      // and Redis copies so the next attempt mints a fresh one, then retry.
      if (res.status === 401) {
        await clearAccessToken();
        lastError = new Error("WCL token expired, retrying");
        continue;
      }

      if (!res.ok) {
        const text = await res.text();
        if (isRetryable(res.status) && attempt < MAX_RETRIES - 1) {
          // Rare by design — a spike here means Warcraft Logs is having trouble.
          logEvent("wcl_retry", { status: res.status, attempt: attempt + 1 });
          lastError = new Error(`WCL ${res.status}`);
          await new Promise((r) => setTimeout(r, RETRY_BACKOFF_MS[attempt]));
          continue;
        }
        throw refusal(res, `HTTP ${res.status}: ${text}`);
      }

      const json = await res.json();
      noteQuota(json.data?.rateLimitData, query);

      if (json.errors && json.errors.length > 0) {
        const detail = json.errors.map((e: { message: string }) => e.message).join(", ");
        throw new WCLError(classifyGraphQLError(detail), `GraphQL: ${detail}`);
      }

      const result = json.data as T;
      setQueryCache(cacheKey, result);
      return result;
    } catch (err) {
      clearTimeout(timeout);

      // AbortController timeout
      if (err instanceof DOMException && err.name === "AbortError") {
        if (attempt < MAX_RETRIES - 1) {
          logEvent("wcl_retry", { status: "timeout", attempt: attempt + 1 });
          lastError = new Error("WCL timeout");
          await new Promise((r) => setTimeout(r, RETRY_BACKOFF_MS[attempt]));
          continue;
        }
        throw new WCLError("timeout", `timed out after ${REQUEST_TIMEOUT_MS / 1000}s`);
      }

      // Already-classified (GraphQL/HTTP) errors pass through; wrap the rest
      // (network failures, etc.) so nothing raw escapes to the client.
      if (err instanceof WCLError) throw err;
      throw new WCLError("upstream", err instanceof Error ? err.message : String(err));
    }
  }

  throw new WCLError("upstream", lastError?.message ?? "failed after retries");
}

// Result-level cache (analysis results, raid overviews, CLA results).
// Backed by a shared store (Upstash Redis on Vercel) when configured, falling
// back to a per-instance Map otherwise — see lib/kv-cache.ts.
export { cacheGet as getCached, cacheSet as setCache } from "./kv-cache";
