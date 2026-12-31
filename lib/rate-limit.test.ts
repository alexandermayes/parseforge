import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// D-16: `isAuthenticatedBotRequest` / `checkCallerRateLimit` give the Discord
// bot its own authenticated rate-limit lane, so the bot's one shared Railway
// egress IP no longer forces every member's `/analyze` call through the same
// per-IP bucket. These tests drive the real sliding-window logic through a
// mocked @upstash/ratelimit — the class records which bucket (constructor
// `prefix`) and which key each `.limit()` call used, so a test can assert
// "never keyed by IP" and "exactly these two keys" without a live Redis.
// Same hoisted-mock-class pattern as lib/discord-interactions.test.ts (mocks
// @/lib/observability) and lib/wcl-client.test.ts / lib/rankings/budget.test.ts
// (vi.resetModules() per test + a fresh dynamic import, since rate-limit.ts
// computes `enabled` and caches limiter instances at module load).

const { limitCalls, setLimitResult, resetLimitState, RatelimitMock, logEventMock } =
  vi.hoisted(() => {
    const limitCalls: Array<{ prefix: string; key: string }> = [];
    const limitResults = new Map<
      string,
      { success: boolean; reset: number } | "throw"
    >();

    function setLimitResult(
      prefix: string,
      result: { success: boolean; reset?: number } | "throw",
    ) {
      if (result === "throw") {
        limitResults.set(prefix, "throw");
        return;
      }
      limitResults.set(prefix, {
        success: result.success,
        reset: result.reset ?? Date.now() + 60_000,
      });
    }

    function resetLimitState() {
      limitCalls.length = 0;
      limitResults.clear();
    }

    class RatelimitMock {
      static slidingWindow = vi.fn((limit: number, window: string) => ({ limit, window }));
      prefix: string;
      limit: (key: string) => Promise<{ success: boolean; reset: number }>;
      constructor(opts: { prefix: string }) {
        this.prefix = opts.prefix;
        this.limit = vi.fn(async (key: string) => {
          limitCalls.push({ prefix: this.prefix, key });
          const result = limitResults.get(this.prefix);
          if (result === "throw") throw new Error("redis down");
          return result ?? { success: true, reset: Date.now() + 60_000 };
        });
      }
    }

    const logEventMock = vi.fn();

    return { limitCalls, setLimitResult, resetLimitState, RatelimitMock, logEventMock };
  });

vi.mock("@upstash/ratelimit", () => ({ Ratelimit: RatelimitMock }));
vi.mock("@upstash/redis", () => ({ Redis: vi.fn() }));
vi.mock("@/lib/observability", () => ({ logEvent: logEventMock }));

const ORIGINAL_ENV = { ...process.env };
const BOT_KEY = "a".repeat(64); // 64-char shared secret used across tests
const CALLER_ID = "123456789012345678"; // 18-digit snowflake

async function loadRateLimit() {
  return import("./rate-limit");
}

function makeRequest(headers: Record<string, string> = {}): Request {
  return new Request("https://parseforge.gg/api/analyze", { headers });
}

beforeEach(() => {
  vi.resetModules();
  resetLimitState();
  logEventMock.mockClear();
  vi.stubEnv("KV_REST_API_URL", "https://example.upstash.io");
  vi.stubEnv("KV_REST_API_TOKEN", "test-token");
});

afterEach(() => {
  vi.unstubAllEnvs();
  process.env = { ...ORIGINAL_ENV };
  vi.clearAllMocks();
});

// ─── checkCallerRateLimit ────────────────────────────────────────────────

describe("checkCallerRateLimit", () => {
  it("Test 1: an authenticated request checks bot-aggregate:discord-bot and bot-member:discord:{id}, never the client IP, and returns null when both allow", async () => {
    vi.stubEnv("BOT_INTERNAL_API_KEY", BOT_KEY);
    const { checkCallerRateLimit, BOT_KEY_HEADER, BOT_CALLER_HEADER } = await loadRateLimit();
    const request = makeRequest({
      [BOT_KEY_HEADER]: BOT_KEY,
      [BOT_CALLER_HEADER]: CALLER_ID,
      "x-forwarded-for": "203.0.113.5",
    });

    const result = await checkCallerRateLimit(request, "analyze");

    expect(result).toBeNull();
    expect(limitCalls).toContainEqual({ prefix: "rl:bot-aggregate", key: "discord-bot" });
    expect(limitCalls).toContainEqual({ prefix: "rl:bot-member", key: `discord:${CALLER_ID}` });
    expect(limitCalls.some((c) => c.key === "203.0.113.5")).toBe(false);
    expect(limitCalls.some((c) => c.prefix === "rl:analyze")).toBe(false);
  });

  it("Test 2: bot-member over its limit returns 429 with the per-IP path's error text and a Retry-After header", async () => {
    vi.stubEnv("BOT_INTERNAL_API_KEY", BOT_KEY);
    setLimitResult("rl:bot-member", { success: false });
    const { checkCallerRateLimit, BOT_KEY_HEADER, BOT_CALLER_HEADER } = await loadRateLimit();
    const request = makeRequest({ [BOT_KEY_HEADER]: BOT_KEY, [BOT_CALLER_HEADER]: CALLER_ID });

    const result = await checkCallerRateLimit(request, "analyze");

    expect(result).not.toBeNull();
    expect(result!.status).toBe(429);
    expect(result!.headers.get("Retry-After")).toBeTruthy();
    const body = await result!.json();
    expect(body).toEqual({ error: "Too many requests. Wait a moment and try again." });
  });

  it("Test 3: no header (BOT_INTERNAL_API_KEY set) falls through to the per-IP bucket keyed by the first x-forwarded-for entry, exactly as before", async () => {
    vi.stubEnv("BOT_INTERNAL_API_KEY", BOT_KEY);
    const { checkCallerRateLimit } = await loadRateLimit();
    const request = makeRequest({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" });

    const result = await checkCallerRateLimit(request, "analyze");

    expect(result).toBeNull();
    expect(limitCalls).toContainEqual({ prefix: "rl:analyze", key: "203.0.113.9" });
    expect(
      limitCalls.some((c) => c.prefix === "rl:bot-member" || c.prefix === "rl:bot-aggregate"),
    ).toBe(false);
  });

  it("Test 4: BOT_INTERNAL_API_KEY unset falls through to the per-IP bucket even with the header present", async () => {
    vi.stubEnv("BOT_INTERNAL_API_KEY", "");
    const { checkCallerRateLimit, BOT_KEY_HEADER } = await loadRateLimit();
    const request = makeRequest({ [BOT_KEY_HEADER]: BOT_KEY, "x-forwarded-for": "203.0.113.9" });

    const result = await checkCallerRateLimit(request, "analyze");

    expect(result).toBeNull();
    expect(limitCalls).toContainEqual({ prefix: "rl:analyze", key: "203.0.113.9" });
  });

  it("Test 5: a 31-character BOT_INTERNAL_API_KEY falls through to the per-IP bucket (fail closed, just under the 32-char floor)", async () => {
    const shortKey = "a".repeat(31);
    vi.stubEnv("BOT_INTERNAL_API_KEY", shortKey);
    const { checkCallerRateLimit, BOT_KEY_HEADER } = await loadRateLimit();
    const request = makeRequest({ [BOT_KEY_HEADER]: shortKey, "x-forwarded-for": "203.0.113.9" });

    const result = await checkCallerRateLimit(request, "analyze");

    expect(result).toBeNull();
    expect(limitCalls).toContainEqual({ prefix: "rl:analyze", key: "203.0.113.9" });
  });

  it("Test 6: a same-length but different-content header falls through to the per-IP bucket, never throws", async () => {
    vi.stubEnv("BOT_INTERNAL_API_KEY", BOT_KEY);
    const { checkCallerRateLimit, BOT_KEY_HEADER } = await loadRateLimit();
    const wrongKey = "b".repeat(BOT_KEY.length);
    const request = makeRequest({ [BOT_KEY_HEADER]: wrongKey, "x-forwarded-for": "203.0.113.9" });

    await expect(checkCallerRateLimit(request, "analyze")).resolves.toBeNull();
    expect(limitCalls).toContainEqual({ prefix: "rl:analyze", key: "203.0.113.9" });
  });

  it("Test 7: a different-length header falls through to the per-IP bucket, never throws", async () => {
    vi.stubEnv("BOT_INTERNAL_API_KEY", BOT_KEY);
    const { checkCallerRateLimit, BOT_KEY_HEADER } = await loadRateLimit();
    const request = makeRequest({
      [BOT_KEY_HEADER]: BOT_KEY + "x",
      "x-forwarded-for": "203.0.113.9",
    });

    await expect(checkCallerRateLimit(request, "analyze")).resolves.toBeNull();
    expect(limitCalls).toContainEqual({ prefix: "rl:analyze", key: "203.0.113.9" });
  });

  it("Test 8: a valid key with no x-discord-user-id returns 400 and makes no limiter call", async () => {
    vi.stubEnv("BOT_INTERNAL_API_KEY", BOT_KEY);
    const { checkCallerRateLimit, BOT_KEY_HEADER } = await loadRateLimit();
    const request = makeRequest({ [BOT_KEY_HEADER]: BOT_KEY });

    const result = await checkCallerRateLimit(request, "analyze");

    expect(result).not.toBeNull();
    expect(result!.status).toBe(400);
    expect(await result!.json()).toEqual({ error: "Missing or invalid caller id." });
    expect(limitCalls).toHaveLength(0);
  });

  it.each(["abc", "123", "1".repeat(21)])(
    "Test 9: a valid key with an invalid caller id (%s) returns 400 and makes no limiter call",
    async (badId) => {
      vi.stubEnv("BOT_INTERNAL_API_KEY", BOT_KEY);
      const { checkCallerRateLimit, BOT_KEY_HEADER, BOT_CALLER_HEADER } = await loadRateLimit();
      const request = makeRequest({ [BOT_KEY_HEADER]: BOT_KEY, [BOT_CALLER_HEADER]: badId });

      const result = await checkCallerRateLimit(request, "analyze");

      expect(result).not.toBeNull();
      expect(result!.status).toBe(400);
      expect(limitCalls).toHaveLength(0);
    },
  );

  it("Test 10: bot-aggregate over its limit returns 429 even when bot-member would allow", async () => {
    vi.stubEnv("BOT_INTERNAL_API_KEY", BOT_KEY);
    setLimitResult("rl:bot-aggregate", { success: false });
    setLimitResult("rl:bot-member", { success: true });
    const { checkCallerRateLimit, BOT_KEY_HEADER, BOT_CALLER_HEADER } = await loadRateLimit();
    const request = makeRequest({ [BOT_KEY_HEADER]: BOT_KEY, [BOT_CALLER_HEADER]: CALLER_ID });

    const result = await checkCallerRateLimit(request, "analyze");

    expect(result).not.toBeNull();
    expect(result!.status).toBe(429);
  });

  it("Test 11: a limiter that throws in the bot path fails open (returns null), matching isRateLimitedKey's contract", async () => {
    vi.stubEnv("BOT_INTERNAL_API_KEY", BOT_KEY);
    setLimitResult("rl:bot-member", "throw");
    const { checkCallerRateLimit, BOT_KEY_HEADER, BOT_CALLER_HEADER } = await loadRateLimit();
    const request = makeRequest({ [BOT_KEY_HEADER]: BOT_KEY, [BOT_CALLER_HEADER]: CALLER_ID });

    await expect(checkCallerRateLimit(request, "analyze")).resolves.toBeNull();
  });

  it("Test 12: never logs or echoes the secret, header value, or Discord id — including on the 429 response body", async () => {
    vi.stubEnv("BOT_INTERNAL_API_KEY", BOT_KEY);
    setLimitResult("rl:bot-member", { success: false }); // exercise the 429 body path too
    const { checkCallerRateLimit, BOT_KEY_HEADER, BOT_CALLER_HEADER } = await loadRateLimit();
    const request = makeRequest({ [BOT_KEY_HEADER]: BOT_KEY, [BOT_CALLER_HEADER]: CALLER_ID });

    const result = await checkCallerRateLimit(request, "analyze");
    const bodyText = result ? JSON.stringify(await result.json()) : "";

    expect(bodyText).not.toContain(BOT_KEY);
    expect(bodyText).not.toContain(CALLER_ID);
    for (const call of logEventMock.mock.calls) {
      const serialized = JSON.stringify(call);
      expect(serialized).not.toContain(BOT_KEY);
      expect(serialized).not.toContain(CALLER_ID);
    }
  });

  it("Test 13: works identically for the raid-overview and report buckets — never keyed by IP for an authenticated request", async () => {
    vi.stubEnv("BOT_INTERNAL_API_KEY", BOT_KEY);
    const { checkCallerRateLimit, BOT_KEY_HEADER, BOT_CALLER_HEADER } = await loadRateLimit();
    const request = makeRequest({
      [BOT_KEY_HEADER]: BOT_KEY,
      [BOT_CALLER_HEADER]: CALLER_ID,
      "x-forwarded-for": "203.0.113.5",
    });

    const raidResult = await checkCallerRateLimit(request, "raid-overview");
    const reportResult = await checkCallerRateLimit(request, "report");

    expect(raidResult).toBeNull();
    expect(reportResult).toBeNull();
    expect(limitCalls.some((c) => c.prefix === "rl:raid-overview")).toBe(false);
    expect(limitCalls.some((c) => c.prefix === "rl:report")).toBe(false);
    expect(limitCalls.filter((c) => c.prefix === "rl:bot-aggregate")).toHaveLength(2);
    expect(limitCalls.filter((c) => c.prefix === "rl:bot-member")).toHaveLength(2);
  });
});

// ─── Supporters ──────────────────────────────────────────────────────────

describe("a signed-in supporter's limits", () => {
  const signedIn = async (supporter: boolean) => {
    vi.stubEnv("NEXT_PUBLIC_PATREON_URL", "https://www.patreon.com/test");
    vi.stubEnv("DISCORD_CLIENT_ID", "1");
    vi.stubEnv("DISCORD_CLIENT_SECRET", "test-client-secret");
    vi.stubEnv("DISCORD_BOT_TOKEN", "test-bot-token");
    vi.stubEnv("SUPPORTER_ROLE_ID", "2");
    const { newSession, sealSession } = await import("./session");
    const session = sealSession(newSession({ id: CALLER_ID, name: "Leeroy" }, supporter));
    return makeRequest({ cookie: `pf_session=${session}`, "x-forwarded-for": "203.0.113.9" });
  };

  it("are three times as high, and count the person instead of the address they share", async () => {
    const { checkRateLimit } = await loadRateLimit();
    await checkRateLimit(await signedIn(true), "analyze");
    expect(limitCalls).toEqual([{ prefix: "rl:analyze:supporter", key: `discord:${CALLER_ID}` }]);
    expect(RatelimitMock.slidingWindow).toHaveBeenLastCalledWith(90, "60 s");
  });

  it("don't apply to someone signed in without the role", async () => {
    const { checkRateLimit } = await loadRateLimit();
    await checkRateLimit(await signedIn(false), "analyze");
    expect(limitCalls).toEqual([{ prefix: "rl:analyze", key: "203.0.113.9" }]);
    expect(RatelimitMock.slidingWindow).toHaveBeenLastCalledWith(30, "60 s");
  });
});
