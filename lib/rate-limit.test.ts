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
    expect(body).toEqual({ error: "Too many requests — please wait a moment and try again." });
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
});
