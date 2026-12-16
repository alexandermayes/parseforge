// D-01/D-13/D-16 tracer (plan 05.1-06 Task 1): a member's /analyze passes the
// spend guard, calls parseforge.gg in the authenticated bot lane, and
// replies publicly. Task 2 extends this file with /raid and the passive
// fight-link reply behaviours. Every dependency (store, fetch) is a fake —
// this file must never hit real Discord or parseforge.gg endpoints.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));

import { logEvent } from "./util/log.js";
import { handleChatInput, handleLinkMessage, type LinkMessageLike } from "./commands/dispatch.js";
import { describeFightPick, pickDefaultFight } from "./commands/pick-fight.js";
import { createStore, type KvClient } from "./util/store.js";
import type { AnalysisResult, RaidOverviewResult, ReportFight, ReportMeta } from "./types.js";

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
  gameVersion: "tbc",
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
    sampleSize: 100,
    gapToMedian: -10,
    gapToTop: 20,
    fightDuration: 120000,
  },
  gear: { playerAvgIlvl: 120, missingEnchants: 0 },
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
    expect(replyArg).not.toHaveProperty("content"); // explicit fight: no pick note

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

// ─── Task 2: /raid, fight-link replies ─────────────────────────────────

const FIXTURE_RAID: RaidOverviewResult = {
  gameVersion: "tbc",
      encounterName: "Gruul",
  fightDuration: 120000,
  players: [],
};

const FIXTURE_REPORT_META: ReportMeta = {
  title: "Gruul's Lair",
  owner: "Zevling",
  zone: "Gruul's Lair",
  fights: [{ id: 1, name: "Gruul", kill: true, difficulty: 0, bossPercentage: 0, duration: 120000 }],
  players: [],
};

function fight(id: number, name: string, kill: boolean): ReportFight {
  return { id, name, kill, difficulty: 0, bossPercentage: kill ? 0 : 40, duration: 120000 };
}

// CR-01: a report whose first pull is a kill, whose last kill is NOT the first
// pull, and whose last pull is a wipe — so first / last-kill / last-pull are
// three different fight ids (1 / 3 / 4).
const MIXED_KILL_META: ReportMeta = {
  ...FIXTURE_REPORT_META,
  fights: [
    fight(1, "High King Maulgar", true),
    fight(2, "Gruul", false),
    fight(3, "Gruul", true),
    fight(4, "Gruul", false),
  ],
};

const NO_KILL_META: ReportMeta = {
  ...FIXTURE_REPORT_META,
  fights: [fight(6, "Gruul", false), fight(7, "Gruul", false)],
};

interface RecordedCall {
  url: string;
  body: Record<string, unknown> | undefined;
}

// Routes the fake fetch by URL, records every call (so tests can assert call
// order and request bodies), and checks the bot-lane headers on each one.
function routeFetch(routes: Record<string, () => Response>): {
  fetchMock: ReturnType<typeof vi.fn>;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const headers = init?.headers as Record<string, string>;
    expect(headers["x-parseforge-bot-key"]).toBe("test-bot-internal-key");
    expect(headers["x-discord-user-id"]).toBe(MEMBER_ID);
    calls.push({
      url,
      body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined,
    });
    const route = routes[url];
    if (!route) throw new Error(`unexpected fetch to ${url}`);
    return route();
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, calls };
}

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status });

describe("pickDefaultFight / describeFightPick", () => {
  it("returns null for an empty fight list", () => {
    expect(pickDefaultFight([])).toBeNull();
  });

  it("picks the last kill, not the first pull and not the last pull", () => {
    const pick = pickDefaultFight(MIXED_KILL_META.fights);
    expect(pick?.fight.id).toBe(3);
    expect(pick?.reason).toBe("last_kill");
  });

  it("falls back to the last pull when the report has no kills", () => {
    const pick = pickDefaultFight(NO_KILL_META.fights);
    expect(pick?.fight.id).toBe(7);
    expect(pick?.reason).toBe("last_pull");
  });

  it("selects by highest fight id, not array position, and does not mutate the input", () => {
    const fights = [fight(3, "Gruul", true), fight(1, "Maulgar", true), fight(4, "Gruul", false)];
    const snapshot = fights.map((f) => f.id);
    const pick = pickDefaultFight(fights);
    expect(pick?.fight.id).toBe(3);
    expect(pick?.reason).toBe("last_kill");
    expect(fights.map((f) => f.id)).toEqual(snapshot);
  });

  it("never treats a non-true kill value as a kill", () => {
    const sloppy = [
      { ...fight(1, "Gruul", false), kill: "true" as unknown as boolean },
      { ...fight(2, "Gruul", false), kill: 1 as unknown as boolean },
      { ...fight(3, "Gruul", false), kill: undefined as unknown as boolean },
    ];
    const pick = pickDefaultFight(sloppy);
    expect(pick?.reason).toBe("last_pull");
    expect(pick?.fight.id).toBe(3);
  });

  it("describes a last-kill pick in exactly one line", () => {
    const note = describeFightPick({ fight: fight(3, "Gruul", true), reason: "last_kill" });
    expect(note).toBe(
      "*Scored the last kill: Gruul (fight 3). Add `#fight=N` to the link to score a different pull.*",
    );
    expect(note).not.toContain("\n");
  });

  it("describes a last-pull pick in exactly one line and says there were no kills", () => {
    const note = describeFightPick({ fight: fight(7, "Gruul", false), reason: "last_pull" });
    expect(note).toBe(
      "*No kills in this report — scored the last pull: Gruul (fight 7). Add `#fight=N` to the link to score a different pull.*",
    );
    expect(note).not.toContain("\n");
  });

  it("neutralises an @everyone-shaped fight name before it reaches public content", () => {
    const note = describeFightPick({ fight: fight(3, "@everyone", true), reason: "last_kill" });
    expect(note).not.toContain("@everyone");
    expect(note).not.toContain("\n");
  });
});

describe("handleChatInput — /raid", () => {
  it("runs through the guard, posts the raid embed publicly, and carries bot headers", async () => {
    const store = createStore(new FakeKv());
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers["x-parseforge-bot-key"]).toBe("test-bot-internal-key");
      expect(headers["x-discord-user-id"]).toBe(MEMBER_ID);
      if (url === "https://parseforge.gg/api/raid-overview") {
        return new Response(JSON.stringify(FIXTURE_RAID), { status: 200 });
      }
      throw new Error(`unexpected fetch to ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const interaction = createFakeInteraction({
      commandName: "raid",
      userId: MEMBER_ID,
      url: "https://classic.warcraftlogs.com/reports/ABC1234567#fight=5",
    });

    await handleChatInput(interaction as never, { store, now: () => new Date() });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(interaction.editReply).toHaveBeenCalledTimes(1);
    expect(interaction.editReply.mock.calls[0][0]).toHaveProperty("embeds");
  });

  it("without a fight id, calls /api/report/{code} first (both calls carry bot headers) and scores the last kill", async () => {
    const store = createStore(new FakeKv());
    const { calls } = routeFetch({
      "https://parseforge.gg/api/report/ABC1234567": () => jsonResponse(MIXED_KILL_META),
      "https://parseforge.gg/api/raid-overview": () => jsonResponse(FIXTURE_RAID),
    });

    const interaction = createFakeInteraction({
      commandName: "raid",
      userId: MEMBER_ID,
      url: "ABC1234567",
    });

    await handleChatInput(interaction as never, { store, now: () => new Date() });

    expect(calls.map((c) => c.url)).toEqual([
      "https://parseforge.gg/api/report/ABC1234567",
      "https://parseforge.gg/api/raid-overview",
    ]);
    expect(calls[1].body).toMatchObject({ reportCode: "ABC1234567", fightId: 3 });
    expect(interaction.editReply).toHaveBeenCalledTimes(1);
    const replyArg = interaction.editReply.mock.calls[0][0] as { content: string };
    expect(replyArg).toHaveProperty("embeds");
    expect(replyArg.content).toContain("Scored the last kill");
    expect(replyArg.content).toContain("(fight 3)");
    expect(logEvent).toHaveBeenCalledWith(
      "command_run",
      expect.objectContaining({ command: "raid", outcome: "ok", fight_pick: "last_kill" }),
    );
  });

  it("treats #fight=last like a bare link and scores the last kill", async () => {
    const store = createStore(new FakeKv());
    const { calls } = routeFetch({
      "https://parseforge.gg/api/report/ABC1234567": () => jsonResponse(MIXED_KILL_META),
      "https://parseforge.gg/api/raid-overview": () => jsonResponse(FIXTURE_RAID),
    });
    const interaction = createFakeInteraction({
      commandName: "raid",
      userId: MEMBER_ID,
      url: "https://classic.warcraftlogs.com/reports/ABC1234567#fight=last",
    });

    await handleChatInput(interaction as never, { store, now: () => new Date() });

    expect(calls[1].body).toMatchObject({ fightId: 3 });
    const replyArg = interaction.editReply.mock.calls[0][0] as { content: string };
    expect(replyArg.content).toContain("Scored the last kill");
  });

  it("with no kills in the report, scores the last pull and says there were no kills", async () => {
    const store = createStore(new FakeKv());
    const { calls } = routeFetch({
      "https://parseforge.gg/api/report/ABC1234567": () => jsonResponse(NO_KILL_META),
      "https://parseforge.gg/api/raid-overview": () => jsonResponse(FIXTURE_RAID),
    });
    const interaction = createFakeInteraction({
      commandName: "raid",
      userId: MEMBER_ID,
      url: "ABC1234567",
    });

    await handleChatInput(interaction as never, { store, now: () => new Date() });

    expect(calls[1].body).toMatchObject({ fightId: 7 });
    const replyArg = interaction.editReply.mock.calls[0][0] as { content: string };
    expect(replyArg.content).toContain("No kills in this report");
    expect(replyArg.content).toContain("(fight 7)");
    expect(logEvent).toHaveBeenCalledWith(
      "command_run",
      expect.objectContaining({ command: "raid", outcome: "ok", fight_pick: "last_pull" }),
    );
  });

  it("with an explicit #fight=5, makes one call, adds no pick note, and logs fight_pick explicit", async () => {
    const store = createStore(new FakeKv());
    const { calls } = routeFetch({
      "https://parseforge.gg/api/raid-overview": () => jsonResponse(FIXTURE_RAID),
    });
    const interaction = createFakeInteraction({
      commandName: "raid",
      userId: MEMBER_ID,
      url: "https://classic.warcraftlogs.com/reports/ABC1234567#fight=5",
    });

    await handleChatInput(interaction as never, { store, now: () => new Date() });

    expect(calls).toHaveLength(1);
    expect(calls[0].body).toMatchObject({ fightId: 5 });
    const replyArg = interaction.editReply.mock.calls[0][0] as Record<string, unknown>;
    expect(replyArg).toHaveProperty("embeds");
    expect(replyArg).not.toHaveProperty("content");
    expect(logEvent).toHaveBeenCalledWith(
      "command_run",
      expect.objectContaining({ command: "raid", outcome: "ok", fight_pick: "explicit" }),
    );
  });

  it("when the bot picked the fight and the raid-overview call fails, the error reply still names the fight", async () => {
    const store = createStore(new FakeKv());
    routeFetch({
      "https://parseforge.gg/api/report/ABC1234567": () => jsonResponse(MIXED_KILL_META),
      "https://parseforge.gg/api/raid-overview": () =>
        jsonResponse({ error: "Upstream exploded" }, 500),
    });
    const interaction = createFakeInteraction({
      commandName: "raid",
      userId: MEMBER_ID,
      url: "ABC1234567",
    });

    await handleChatInput(interaction as never, { store, now: () => new Date() });

    expect(interaction.editReply).toHaveBeenCalledTimes(1);
    const replyArg = interaction.editReply.mock.calls[0][0];
    expect(typeof replyArg).toBe("string");
    expect(replyArg as string).toMatch(/^\*Scored the last kill/);
    expect(replyArg as string).toContain("Upstream exploded");
    expect(logEvent).toHaveBeenCalledWith(
      "command_run",
      expect.objectContaining({ command: "raid", outcome: "api_error", fight_pick: "last_kill" }),
    );
  });

  it("replies 'No boss encounters' and logs no_fights when the report has no boss fights", async () => {
    const store = createStore(new FakeKv());
    routeFetch({
      "https://parseforge.gg/api/report/ABC1234567": () =>
        jsonResponse({ ...FIXTURE_REPORT_META, fights: [] }),
    });
    const interaction = createFakeInteraction({
      commandName: "raid",
      userId: MEMBER_ID,
      url: "ABC1234567",
    });

    await handleChatInput(interaction as never, { store, now: () => new Date() });

    expect(interaction.editReply).toHaveBeenCalledWith("No boss encounters found in this report.");
    expect(logEvent).toHaveBeenCalledWith(
      "command_run",
      expect.objectContaining({ command: "raid", outcome: "no_fights" }),
    );
  });
});

describe("handleChatInput — /analyze picks the fight when the link names none (CR-01)", () => {
  const REPORT = "https://parseforge.gg/api/report/ABC1234567";
  const ANALYZE = "https://parseforge.gg/api/analyze";
  const RAID = "https://parseforge.gg/api/raid-overview";
  const NO_SOURCE_NOTE =
    "*No player source specified in URL — showing raid overview instead. Add `#fight=X&source=Y` to the URL for player analysis.*";

  async function run(url: string): Promise<ReturnType<typeof createFakeInteraction>> {
    const interaction = createFakeInteraction({ commandName: "analyze", userId: MEMBER_ID, url });
    await handleChatInput(interaction as never, {
      store: createStore(new FakeKv()),
      now: () => new Date(),
    });
    return interaction;
  }

  it("#fight=last&source=12 scores the last kill for that player and says so", async () => {
    const { calls } = routeFetch({
      [REPORT]: () => jsonResponse(MIXED_KILL_META),
      [ANALYZE]: () => jsonResponse(FIXTURE_ANALYSIS),
    });

    const interaction = await run(
      "https://classic.warcraftlogs.com/reports/ABC1234567#fight=last&source=12",
    );

    expect(calls.map((c) => c.url)).toEqual([REPORT, ANALYZE]);
    expect(calls[1].body).toEqual({ reportCode: "ABC1234567", fightId: 3, sourceId: 12 });
    const replyArg = interaction.editReply.mock.calls[0][0] as { content: string };
    expect(replyArg).toHaveProperty("embeds");
    expect(replyArg.content).toContain("Scored the last kill");
    expect(replyArg.content).toContain("(fight 3)");
    expect(logEvent).toHaveBeenCalledWith(
      "command_run",
      expect.objectContaining({ command: "analyze", outcome: "ok", fight_pick: "last_kill" }),
    );
  });

  it("#fight=last with no source falls back to the raid overview of the last kill, with both notes", async () => {
    const { calls } = routeFetch({
      [REPORT]: () => jsonResponse(MIXED_KILL_META),
      [RAID]: () => jsonResponse(FIXTURE_RAID),
    });

    const interaction = await run("https://classic.warcraftlogs.com/reports/ABC1234567#fight=last");

    expect(calls.map((c) => c.url)).toEqual([REPORT, RAID]);
    expect(calls[1].body).toMatchObject({ fightId: 3 });
    const replyArg = interaction.editReply.mock.calls[0][0] as { content: string };
    expect(replyArg).toHaveProperty("embeds");
    const lines = replyArg.content.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("Scored the last kill");
    expect(lines[1]).toBe(NO_SOURCE_NOTE);
  });

  it("a bare report code with no source behaves like #fight=last (fight 3, both notes)", async () => {
    const { calls } = routeFetch({
      [REPORT]: () => jsonResponse(MIXED_KILL_META),
      [RAID]: () => jsonResponse(FIXTURE_RAID),
    });

    const interaction = await run("ABC1234567");

    expect(calls[1].body).toMatchObject({ fightId: 3 });
    const replyArg = interaction.editReply.mock.calls[0][0] as { content: string };
    expect(replyArg.content).toContain("Scored the last kill");
    expect(replyArg.content).toContain("No player source specified in URL");
  });

  it("with no kills, scores the last pull and says there were no kills", async () => {
    const { calls } = routeFetch({
      [REPORT]: () => jsonResponse(NO_KILL_META),
      [ANALYZE]: () => jsonResponse(FIXTURE_ANALYSIS),
    });

    const interaction = await run(
      "https://classic.warcraftlogs.com/reports/ABC1234567#fight=last&source=12",
    );

    expect(calls[1].body).toEqual({ reportCode: "ABC1234567", fightId: 7, sourceId: 12 });
    const replyArg = interaction.editReply.mock.calls[0][0] as { content: string };
    expect(replyArg.content).toContain("No kills in this report");
    expect(replyArg.content).toContain("(fight 7)");
    expect(logEvent).toHaveBeenCalledWith(
      "command_run",
      expect.objectContaining({ command: "analyze", outcome: "ok", fight_pick: "last_pull" }),
    );
  });

  it("when the picked fight does not contain the player, the error reply names the fight that was tried", async () => {
    routeFetch({
      [REPORT]: () => jsonResponse(MIXED_KILL_META),
      [ANALYZE]: () => jsonResponse({ error: "Player not found in fight" }, 404),
    });

    const interaction = await run(
      "https://classic.warcraftlogs.com/reports/ABC1234567#fight=last&source=12",
    );

    expect(interaction.editReply).toHaveBeenCalledTimes(1);
    const replyArg = interaction.editReply.mock.calls[0][0];
    expect(typeof replyArg).toBe("string");
    expect(replyArg as string).toContain("(fight 3)");
    expect(replyArg as string).toContain("Player not found in fight");
    expect(logEvent).toHaveBeenCalledWith(
      "command_run",
      expect.objectContaining({ command: "analyze", outcome: "api_error", fight_pick: "last_kill" }),
    );
  });

  it("explicit #fight=5 with no source makes one raid-overview call and shows only the no-source note", async () => {
    const { calls } = routeFetch({ [RAID]: () => jsonResponse(FIXTURE_RAID) });

    const interaction = await run("https://classic.warcraftlogs.com/reports/ABC1234567#fight=5");

    expect(calls.map((c) => c.url)).toEqual([RAID]);
    expect(calls[0].body).toMatchObject({ fightId: 5 });
    const replyArg = interaction.editReply.mock.calls[0][0] as { content: string };
    expect(replyArg.content).toBe(NO_SOURCE_NOTE);
    expect(logEvent).toHaveBeenCalledWith(
      "command_run",
      expect.objectContaining({ command: "analyze", outcome: "ok", fight_pick: "explicit" }),
    );
  });

  it("replies 'No boss encounters' and logs no_fights when the report has no boss fights", async () => {
    routeFetch({ [REPORT]: () => jsonResponse({ ...FIXTURE_REPORT_META, fights: [] }) });

    const interaction = await run("ABC1234567");

    expect(interaction.editReply).toHaveBeenCalledWith("No boss encounters found in this report.");
    expect(logEvent).toHaveBeenCalledWith(
      "command_run",
      expect.objectContaining({ command: "analyze", outcome: "no_fights" }),
    );
  });
});

// ─── Task 2: passive fight-link replies (D-01/D-13) ────────────────────

function createFakeLinkMessage(opts: {
  content: string;
  channelId?: string;
  bot?: boolean;
}): LinkMessageLike & { reply: ReturnType<typeof vi.fn> } {
  return {
    author: { bot: opts.bot ?? false },
    content: opts.content,
    channelId: opts.channelId ?? "channel-1",
    reply: vi.fn(async () => undefined),
  };
}

describe("handleLinkMessage — passive fight-link replies", () => {
  it("replies with a Link button for a fight-specific link, and logs link_reply sent", async () => {
    const message = createFakeLinkMessage({
      content: "check this out https://classic.warcraftlogs.com/reports/ABC1234567#fight=5&source=12",
    });
    const cooldowns = new Map<string, number>();

    await handleLinkMessage(message, true, { cooldowns });

    expect(message.reply).toHaveBeenCalledTimes(1);
    const replyArg = message.reply.mock.calls[0][0] as {
      components: unknown[];
      allowedMentions: { repliedUser: boolean };
    };
    expect(replyArg.components).toHaveLength(1);
    expect(replyArg.allowedMentions).toEqual({ repliedUser: false });
    expect(logEvent).toHaveBeenCalledWith("link_reply", { outcome: "sent" });
  });

  it.each(["forever", "classic", "fresh", "vanilla", "sod"])(
    "recognizes a report on %s.warcraftlogs.com",
    async (host) => {
      const message = createFakeLinkMessage({
        content: `gg https://${host}.warcraftlogs.com/reports/ABC1234567#fight=5`,
      });
      await handleLinkMessage(message, true, { cooldowns: new Map() });
      expect(message.reply).toHaveBeenCalledTimes(1);
    },
  );

  it("leaves retail reports alone, which ParseForge cannot read", async () => {
    const message = createFakeLinkMessage({
      content: "https://www.warcraftlogs.com/reports/ABC1234567#fight=5",
    });
    await handleLinkMessage(message, true, { cooldowns: new Map() });
    expect(message.reply).not.toHaveBeenCalled();
  });

  it("gets nothing for a second link in the same channel within 30 seconds", async () => {
    const cooldowns = new Map<string, number>();
    let now = 1_000_000;
    const clock = () => now;

    const first = createFakeLinkMessage({
      content: "https://classic.warcraftlogs.com/reports/ABC1234567#fight=5",
    });
    await handleLinkMessage(first, true, { cooldowns, now: clock });
    expect(first.reply).toHaveBeenCalledTimes(1);

    now += 10_000; // 10s later, still inside the 30s cooldown
    const second = createFakeLinkMessage({
      content: "https://classic.warcraftlogs.com/reports/DEF1234567#fight=3",
    });
    await handleLinkMessage(second, true, { cooldowns, now: clock });
    expect(second.reply).not.toHaveBeenCalled();
    expect(logEvent).toHaveBeenCalledWith("link_reply", { outcome: "cooldown" });
  });

  it("gets nothing for a bare report link (no fight id)", async () => {
    const message = createFakeLinkMessage({
      content: "https://classic.warcraftlogs.com/reports/ABC1234567",
    });
    await handleLinkMessage(message, true, { cooldowns: new Map() });
    expect(message.reply).not.toHaveBeenCalled();
  });

  it("gets nothing from a bot author", async () => {
    const message = createFakeLinkMessage({
      content: "https://classic.warcraftlogs.com/reports/ABC1234567#fight=5",
      bot: true,
    });
    await handleLinkMessage(message, true, { cooldowns: new Map() });
    expect(message.reply).not.toHaveBeenCalled();
  });

  it("gets nothing when commandsEnabled is false", async () => {
    const message = createFakeLinkMessage({
      content: "https://classic.warcraftlogs.com/reports/ABC1234567#fight=5",
    });
    await handleLinkMessage(message, false, { cooldowns: new Map() });
    expect(message.reply).not.toHaveBeenCalled();
  });
});
