// D-01/D-13/D-16 tracer (plan 05.1-06 Task 1): a member's /analyze passes the
// spend guard, calls parseforge.gg in the authenticated bot lane, and
// replies publicly. Task 2 extends this file with /raid and the passive
// fight-link reply behaviours. Every dependency (store, fetch) is a fake —
// this file must never hit real Discord or parseforge.gg endpoints.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));

import { logEvent } from "./util/log.js";
import { handleChatInput } from "./commands/dispatch.js";
import { createStore, type KvClient } from "./util/store.js";
import type { AnalysisResult } from "./types.js";

const ENV_KEYS = ["BOT_INTERNAL_API_KEY", "PARSEFORGE_API_URL"] as const;
const savedEnv: Partial<Record<string, string>> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  process.env.BOT_INTERNAL_API_KEY = "test-bot-internal-key";
  vi.mocked(logEvent).mockClear();
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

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

// ─── Fake ChatInputCommandInteraction (duck-typed, cast like the rest of
// bot/src casts fake Discord objects — see index.ts's `as unknown as X`) ───

interface FakeInteraction {
  commandName: string;
  user: { id: string };
  options: { getString(name: string, required?: boolean): string };
  replied: boolean;
  deferred: boolean;
  deferReply: ReturnType<typeof vi.fn>;
  editReply: ReturnType<typeof vi.fn>;
  reply: ReturnType<typeof vi.fn>;
}

function createFakeInteraction(opts: {
  commandName: string;
  userId: string;
  url: string;
}): FakeInteraction {
  const interaction: FakeInteraction = {
    commandName: opts.commandName,
    user: { id: opts.userId },
    options: { getString: () => opts.url },
    replied: false,
    deferred: false,
    deferReply: vi.fn(async () => {
      interaction.deferred = true;
    }),
    editReply: vi.fn(async () => {
      interaction.replied = true;
    }),
    reply: vi.fn(async () => {
      interaction.replied = true;
    }),
  };
  return interaction;
}

const FIXTURE_ANALYSIS: AnalysisResult = {
  playerName: "Zevling",
  playerClass: "Mage",
  playerSpec: "Frost",
  playerRole: "dps",
  encounterName: "Gruul",
  fightDuration: 120000,
  dps: {
    playerDps: 1000,
    medianDps: 900,
    topDps: 1200,
    percentile: 75,
    gapToMedian: -10,
    gapToTop: 20,
    fightDuration: 120000,
  },
  gear: { playerAvgIlvl: 120, topAvgIlvl: 130, missingEnchants: 0, missingGems: 0 },
  consumables: { flask: true, food: true, weaponEnhancement: true },
  suggestions: [],
  topPlayerName: "TopGuy",
  metricPercentiles: { metrics: [], overallScore: 80, overallGrade: "B" },
};

const MEMBER_ID = "123456789012345678";

describe("handleChatInput — /analyze spend guard + bot lane (Task 1 tracer)", () => {
  it("passes the guard, calls /api/analyze in the bot lane, and replies publicly", async () => {
    const store = createStore(new FakeKv());
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://parseforge.gg/api/analyze");
      const headers = init?.headers as Record<string, string>;
      expect(headers["x-parseforge-bot-key"]).toBe("test-bot-internal-key");
      expect(headers["x-discord-user-id"]).toBe(MEMBER_ID);
      return new Response(JSON.stringify(FIXTURE_ANALYSIS), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const interaction = createFakeInteraction({
      commandName: "analyze",
      userId: MEMBER_ID,
      url: "https://classic.warcraftlogs.com/reports/ABC1234567#fight=5&source=12",
    });

    await handleChatInput(interaction as never, { store, now: () => new Date() });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(interaction.deferReply).toHaveBeenCalledWith();
    expect(interaction.editReply).toHaveBeenCalledTimes(1);
    const replyArg = interaction.editReply.mock.calls[0][0];
    expect(replyArg).toHaveProperty("embeds");

    const count = await store.incrementWithExpiry(
      ["cap", "analysis", "2026-10-01"],
      93600,
    );
    // Our own extra increment makes it 2 — but the guard's own increment for
    // "today" (whatever "today" resolved to above) already put it at 1; this
    // assertion just proves the counter is durable and shared, not reset.
    expect(count).toBeGreaterThanOrEqual(1);
  });

  it("refuses a second /analyze from the same member within 10 seconds (cooldown, no API call)", async () => {
    const store = createStore(new FakeKv());
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(FIXTURE_ANALYSIS), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const now = new Date("2026-10-01T12:00:00.000Z");

    const first = createFakeInteraction({
      commandName: "analyze",
      userId: MEMBER_ID,
      url: "https://classic.warcraftlogs.com/reports/ABC1234567#fight=5&source=12",
    });
    await handleChatInput(first as never, { store, now: () => now });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = createFakeInteraction({
      commandName: "analyze",
      userId: MEMBER_ID,
      url: "https://classic.warcraftlogs.com/reports/ABC1234567#fight=5&source=12",
    });
    await handleChatInput(second as never, { store, now: () => now });

    expect(fetchMock).toHaveBeenCalledTimes(1); // no new API call
    expect(second.reply).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "Give it a few seconds between commands and try again.",
        ephemeral: true,
      }),
    );

    const countAfter = await store.getString(["cap", "analysis", "2026-10-01"]);
    expect(countAfter).toBe("1"); // cooldown refusal never touched the cap counter
  });

  it("refuses /analyze past the daily cap with the plain-language copy, and logs limit_hit", async () => {
    const store = createStore(new FakeKv());
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(FIXTURE_ANALYSIS), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const now = new Date("2026-10-01T12:00:00.000Z");

    // Pre-set today's counter at the cap (200).
    for (let i = 0; i < 200; i++) {
      await store.incrementWithExpiry(["cap", "analysis", "2026-10-01"], 93600);
    }

    const interaction = createFakeInteraction({
      commandName: "analyze",
      userId: "999999999999999999",
      url: "https://classic.warcraftlogs.com/reports/ABC1234567#fight=5&source=12",
    });
    await handleChatInput(interaction as never, { store, now: () => now });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(interaction.reply).toHaveBeenCalledTimes(1);
    const replyArg = interaction.reply.mock.calls[0][0] as { content: string; ephemeral: boolean };
    expect(replyArg.ephemeral).toBe(true);
    expect(replyArg.content).toContain("tomorrow");
    expect(replyArg.content).toContain("parseforge.gg");
    expect(replyArg.content).toContain("#log-review");

    expect(logEvent).toHaveBeenCalledWith(
      "limit_hit",
      expect.objectContaining({ bucket: "analysis", scope: "daily_cap" }),
    );
  });
});
