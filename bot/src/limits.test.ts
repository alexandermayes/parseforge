// D-16 spend guard unit tests (plan 05.1-06 Task 2): cooldown release over
// time, UTC-day cap keying, the shared analysis/help bucket split, and the
// fail-closed contract on a null or throwing store.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));

import { logEvent } from "./util/log.js";
import {
  checkCommandAllowed,
  dailyCapFor,
  utcDayKey,
  COMMAND_COOLDOWN_MS,
} from "./util/limits.js";
import { createStore, type KvClient, type BotStore } from "./util/store.js";

// ─── Minimal in-memory KvClient fake (same pattern as feedback-loop.test.ts) ──

class FakeKv implements KvClient {
  private strings = new Map<string, { value: string; expiresAt?: number }>();

  private expireIfNeeded(key: string): void {
    const entry = this.strings.get(key);
    if (entry?.expiresAt !== undefined && Date.now() > entry.expiresAt) {
      this.strings.delete(key);
    }
  }

  async get<T = string>(key: string): Promise<T | null> {
    this.expireIfNeeded(key);
    const entry = this.strings.get(key);
    return entry ? (entry.value as unknown as T) : null;
  }
  async set(
    key: string,
    value: string,
    opts?: { nx?: boolean; px?: number; ex?: number },
  ): Promise<string | null> {
    this.expireIfNeeded(key);
    if (opts?.nx && this.strings.has(key)) return null;
    const expiresAt =
      opts?.px !== undefined
        ? Date.now() + opts.px
        : opts?.ex !== undefined
          ? Date.now() + opts.ex * 1000
          : undefined;
    this.strings.set(key, { value, expiresAt });
    return "OK";
  }
  async del(...keys: string[]): Promise<number> {
    let count = 0;
    for (const k of keys) if (this.strings.delete(k)) count += 1;
    return count;
  }
  async expire(key: string, seconds: number): Promise<number> {
    const entry = this.strings.get(key);
    if (!entry) return 0;
    entry.expiresAt = Date.now() + seconds * 1000;
    return 1;
  }
  async incr(key: string): Promise<number> {
    this.expireIfNeeded(key);
    const entry = this.strings.get(key);
    const next = (entry ? Number(entry.value) : 0) + 1;
    this.strings.set(key, { value: String(next), expiresAt: entry?.expiresAt });
    return next;
  }
  async hgetall<T extends Record<string, unknown> = Record<string, string>>(): Promise<T | null> {
    return null;
  }
  async hset(): Promise<number> {
    return 0;
  }
  async sadd(): Promise<number> {
    return 0;
  }
  async srem(): Promise<number> {
    return 0;
  }
  async smembers(): Promise<string[]> {
    return [];
  }
  async zadd(): Promise<number | null> {
    return null;
  }
  async zcount(): Promise<number> {
    return 0;
  }
  async zremrangebyscore(): Promise<number> {
    return 0;
  }
}

function freshStore(): BotStore {
  return createStore(new FakeKv());
}

beforeEach(() => {
  vi.mocked(logEvent).mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("utcDayKey", () => {
  it("formats a Date as YYYY-MM-DD in UTC", () => {
    expect(utcDayKey(new Date("2026-10-01T23:59:59.000Z"))).toBe("2026-10-01");
    expect(utcDayKey(new Date("2026-10-02T00:00:00.000Z"))).toBe("2026-10-02");
  });
});

describe("dailyCapFor", () => {
  const saved: Partial<Record<string, string>> = {};
  beforeEach(() => {
    saved.ANALYSIS_DAILY_CAP = process.env.ANALYSIS_DAILY_CAP;
    saved.HELP_DAILY_CAP = process.env.HELP_DAILY_CAP;
    delete process.env.ANALYSIS_DAILY_CAP;
    delete process.env.HELP_DAILY_CAP;
  });
  afterEach(() => {
    if (saved.ANALYSIS_DAILY_CAP === undefined) delete process.env.ANALYSIS_DAILY_CAP;
    else process.env.ANALYSIS_DAILY_CAP = saved.ANALYSIS_DAILY_CAP;
    if (saved.HELP_DAILY_CAP === undefined) delete process.env.HELP_DAILY_CAP;
    else process.env.HELP_DAILY_CAP = saved.HELP_DAILY_CAP;
  });

  it("defaults to 200 for analysis and 100 for help", () => {
    expect(dailyCapFor("analysis")).toBe(200);
    expect(dailyCapFor("help")).toBe(100);
  });

  it("reads the env var when set to a positive number", () => {
    process.env.ANALYSIS_DAILY_CAP = "5";
    expect(dailyCapFor("analysis")).toBe(5);
  });

  it("falls back to the default on a missing or non-positive value", () => {
    process.env.ANALYSIS_DAILY_CAP = "0";
    expect(dailyCapFor("analysis")).toBe(200);
    process.env.ANALYSIS_DAILY_CAP = "-5";
    expect(dailyCapFor("analysis")).toBe(200);
    process.env.ANALYSIS_DAILY_CAP = "not-a-number";
    expect(dailyCapFor("analysis")).toBe(200);
  });
});

describe("checkCommandAllowed — cooldown release over time", () => {
  it("releases the per-member cooldown key after COMMAND_COOLDOWN_MS (fake clock)", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-01T12:00:00.000Z"));
    const store = freshStore();

    const first = await checkCommandAllowed(
      { command: "analyze", userId: "u1", now: new Date() },
      { store },
    );
    expect(first.ok).toBe(true);

    const second = await checkCommandAllowed(
      { command: "analyze", userId: "u1", now: new Date() },
      { store },
    );
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.reason).toBe("cooldown");

    vi.advanceTimersByTime(COMMAND_COOLDOWN_MS + 1);

    const third = await checkCommandAllowed(
      { command: "analyze", userId: "u1", now: new Date() },
      { store },
    );
    expect(third.ok).toBe(true);
  });
});

describe("checkCommandAllowed — daily cap keyed by UTC day", () => {
  afterEach(() => {
    delete process.env.ANALYSIS_DAILY_CAP;
    delete process.env.HELP_DAILY_CAP;
  });

  it("starts a new UTC day's counter at 1", async () => {
    const store = freshStore();
    process.env.ANALYSIS_DAILY_CAP = "1";

    const day1 = new Date("2026-10-01T23:59:00.000Z");
    const first = await checkCommandAllowed(
      { command: "analyze", userId: "u1", now: day1 },
      { store },
    );
    expect(first.ok).toBe(true);

    // Different member, same UTC day — hits the already-spent cap of 1.
    const second = await checkCommandAllowed(
      { command: "analyze", userId: "u2", now: day1 },
      { store },
    );
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.reason).toBe("daily_cap");

    const day2 = new Date("2026-10-02T00:01:00.000Z");
    const third = await checkCommandAllowed(
      { command: "analyze", userId: "u3", now: day2 },
      { store },
    );
    expect(third.ok).toBe(true);
  });

  it("shares the analysis counter between /analyze and /raid; help uses its own", async () => {
    const store = freshStore();
    process.env.ANALYSIS_DAILY_CAP = "2";
    process.env.HELP_DAILY_CAP = "1";
    const now = new Date("2026-10-01T12:00:00.000Z");

    const analyze1 = await checkCommandAllowed({ command: "analyze", userId: "a", now }, { store });
    expect(analyze1.ok).toBe(true); // 1st hit on "analysis"

    const raid1 = await checkCommandAllowed({ command: "raid", userId: "b", now }, { store });
    expect(raid1.ok).toBe(true); // 2nd hit on the SAME "analysis" bucket, still <= cap of 2

    const analyze2 = await checkCommandAllowed({ command: "analyze", userId: "c", now }, { store });
    expect(analyze2.ok).toBe(false); // 3rd hit on "analysis", over the cap of 2

    const help1 = await checkCommandAllowed({ command: "help", userId: "d", now }, { store });
    expect(help1.ok).toBe(true); // help's own counter, unaffected by analysis's cap
  });
});

describe("checkCommandAllowed — supporters", () => {
  afterEach(() => {
    delete process.env.ANALYSIS_DAILY_CAP;
    delete process.env.HELP_DAILY_CAP;
  });

  it("aren't held to the analysis cap and don't use it up, but keep the cooldown and the /help cap", async () => {
    process.env.ANALYSIS_DAILY_CAP = "1";
    process.env.HELP_DAILY_CAP = "1";
    const store = freshStore();
    const now = new Date();
    const run = (command: string, userId: string, supporter: boolean) =>
      checkCommandAllowed({ command, userId, supporter, now }, { store });

    expect((await run("raid", "s1", true)).ok).toBe(true);
    expect((await run("raid", "s1", true)).ok).toBe(false);
    expect((await run("raid", "s2", true)).ok).toBe(true);
    expect((await run("raid", "m1", false)).ok).toBe(true);
    expect((await run("raid", "m2", false)).ok).toBe(false);
    expect((await run("raid", "s3", true)).ok).toBe(true);

    expect((await run("help", "s4", true)).ok).toBe(true);
    expect((await run("help", "s5", true)).ok).toBe(false);
  });
});

describe("checkCommandAllowed — fails closed", () => {
  it("returns unavailable when the store is null", async () => {
    const result = await checkCommandAllowed(
      { command: "analyze", userId: "u1", now: new Date() },
      { store: null },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("unavailable");
  });

  it("returns unavailable when the store throws mid-check", async () => {
    const throwingStore = {
      setIfAbsent: vi.fn().mockRejectedValue(new Error("redis down")),
      incrementWithExpiry: vi.fn(),
    } as unknown as BotStore;

    const result = await checkCommandAllowed(
      { command: "analyze", userId: "u1", now: new Date() },
      { store: throwingStore },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("unavailable");
  });

  it("logs limit_hit with bucket and scope on every refusal — never a user id", async () => {
    await checkCommandAllowed({ command: "analyze", userId: "u1", now: new Date() }, { store: null });
    expect(logEvent).toHaveBeenCalledWith(
      "limit_hit",
      expect.objectContaining({ bucket: "analysis", scope: "unavailable" }),
    );
    const loggedProps = vi.mocked(logEvent).mock.calls[0][1] as Record<string, unknown>;
    expect(JSON.stringify(loggedProps)).not.toContain("u1");
  });
});
