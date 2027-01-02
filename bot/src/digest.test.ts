// D-01/D-09: the daily #ops digest and the duplicate-proof forum backfill.
// The backfill's only filing call is `fileFeedback` — never GitHub issue
// creation directly. Extends the phase's fakes; never hits real Discord,
// GitHub or Upstash.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));

import {
  buildDigestMessage,
  msUntilNext9amPT,
  runBackfill,
  runDigest,
  type DigestClient,
} from "./digest.js";
import { fileFeedback, type FeedbackMessage, type FileFeedbackResult } from "./feedback.js";
import { createStore, type KvClient } from "./util/store.js";

const ENV_KEYS = [
  "FEEDBACK_CHANNEL_ID",
  "OPS_CHANNEL_ID",
  "GITHUB_TOKEN",
  "GITHUB_REPO",
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
] as const;
const savedEnv: Partial<Record<string, string>> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  process.env.FEEDBACK_CHANNEL_ID = "feedback-forum-1";
  process.env.GITHUB_TOKEN = "test-token";
  process.env.GITHUB_REPO = "alexandermayes/parseforge";
  process.env.KV_REST_API_URL = "https://fake-redis.example";
  process.env.KV_REST_API_TOKEN = "fake-redis-token";
  delete process.env.OPS_CHANNEL_ID;
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  vi.restoreAllMocks();
});

// ─── In-memory KvClient fake (honours nx/px/ex) — same shape used across
// this phase's test files. ────────────────────────────────────────────

class FakeKv implements KvClient {
  private strings = new Map<string, { value: string; expiresAt?: number }>();
  private hashes = new Map<string, Record<string, string>>();
  private sortedSets = new Map<string, Array<{ score: number; member: string }>>();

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
    for (const k of keys) {
      if (this.strings.delete(k)) count += 1;
      if (this.hashes.delete(k)) count += 1;
    }
    return count;
  }

  async expire(key: string, seconds: number): Promise<number> {
    const entry = this.strings.get(key);
    if (!entry) return 0;
    entry.expiresAt = Date.now() + seconds * 1000;
    return 1;
  }

  async incr(key: string): Promise<number> {
    const entry = this.strings.get(key);
    const next = (entry ? Number(entry.value) : 0) + 1;
    this.strings.set(key, { value: String(next), expiresAt: entry?.expiresAt });
    return next;
  }

  async hgetall<T extends Record<string, unknown> = Record<string, string>>(
    key: string,
  ): Promise<T | null> {
    const hash = this.hashes.get(key);
    return hash ? (hash as unknown as T) : null;
  }

  async hset(key: string, value: Record<string, unknown>): Promise<number> {
    const existing = this.hashes.get(key) ?? {};
    const merged: Record<string, string> = { ...existing };
    for (const [k, v] of Object.entries(value)) merged[k] = String(v);
    this.hashes.set(key, merged);
    return Object.keys(value).length;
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

  async zadd(key: string, score: { score: number; member: string }): Promise<number | null> {
    const set = this.sortedSets.get(key) ?? [];
    set.push(score);
    this.sortedSets.set(key, set);
    return 1;
  }

  async zcount(key: string, min: number | string, max: number | string): Promise<number> {
    const set = this.sortedSets.get(key) ?? [];
    const lo = typeof min === "string" ? -Infinity : min;
    const hi = typeof max === "string" ? Infinity : max;
    return set.filter((entry) => entry.score >= lo && entry.score <= hi).length;
  }

  async zremrangebyscore(key: string, min: number | string, max: number | string): Promise<number> {
    const set = this.sortedSets.get(key) ?? [];
    const lo = typeof min === "string" ? -Infinity : min;
    const hi = typeof max === "string" ? Infinity : max;
    const kept = set.filter((entry) => !(entry.score >= lo && entry.score <= hi));
    const removed = set.length - kept.length;
    this.sortedSets.set(key, kept);
    return removed;
  }

  /** Test-only introspection: every member currently in a sorted set key. */
  dumpSortedSet(key: string): Array<{ score: number; member: string }> {
    return this.sortedSets.get(key) ?? [];
  }
}

describe("runBackfill (D-09: single filing entry point, never double-files)", () => {
  function createFakeThread(
    id: string,
    createdTimestamp: number,
    starter: Record<string, unknown> | null,
  ) {
    return {
      id,
      createdTimestamp,
      async fetchStarterMessage() {
        return starter;
      },
    };
  }

  function createFakeStarter(id: string, authorBot: boolean) {
    return {
      id,
      content: "report text",
      attachments: { size: 0 },
      guild: { id: "guild-1" },
      channel: { id: `thread-${id}`, isThread: () => true },
      author: { id: "author-1", bot: authorBot },
      createdAt: new Date(),
      async react() {},
    };
  }

  function createFakeForumChannel(
    active: Array<ReturnType<typeof createFakeThread>>,
    archived: Array<ReturnType<typeof createFakeThread>>,
  ) {
    return {
      threads: {
        async fetchActive() {
          return { threads: new Map(active.map((t) => [t.id, t])) };
        },
        async fetchArchived() {
          return { threads: new Map(archived.map((t) => [t.id, t])) };
        },
      },
    };
  }

  function createFakeClient(channel: unknown): DigestClient {
    return {
      channels: {
        fetch: async (id: string) => (id === "feedback-forum-1" ? (channel as never) : null),
      },
    };
  }

  it("files only the unfiled, non-bot starters from the last 35 days — a post missed two weeks ago still files, a 40-day-old one and a bot-authored one are skipped, and GitHub issue creation is never called from here", async () => {
    const now = Date.now();
    const unfiledStarter = createFakeStarter("unfiled-msg", false);
    const alreadyFiledStarter = createFakeStarter("already-filed-msg", false);
    const oldStarter = createFakeStarter("old-msg", false);
    const botStarter = createFakeStarter("bot-msg", true);
    const missedStarter = createFakeStarter("missed-in-outage-msg", false);

    const activeThread = createFakeThread("active-1", now - 2 * 60 * 60 * 1000, unfiledStarter);
    const archivedThread = createFakeThread(
      "archived-1",
      now - 10 * 60 * 60 * 1000,
      alreadyFiledStarter,
    );
    const DAY = 24 * 60 * 60 * 1000;
    const oldThread = createFakeThread("old-1", now - 40 * DAY, oldStarter);
    // Posted while storage was down, and long past the old 48-hour window.
    const missedThread = createFakeThread("missed-1", now - 14 * DAY, missedStarter);
    const botThread = createFakeThread("bot-1", now - 1 * 60 * 60 * 1000, botStarter);

    const channel = createFakeForumChannel(
      [activeThread, botThread, missedThread],
      [archivedThread, oldThread],
    );
    const client = createFakeClient(channel);

    const fileCalls: Array<{ source: string; messageId: string }> = [];
    const fakeFileFeedback = async (input: {
      message: FeedbackMessage;
      source: string;
      labels: string[];
    }): Promise<FileFeedbackResult | null> => {
      fileCalls.push({ source: input.source, messageId: input.message.id });
      if (input.message.id === "already-filed-msg") {
        return { issueNumber: 10, deduped: true };
      }
      return { issueNumber: 20, deduped: false };
    };

    const result = await runBackfill(client, { fileFeedback: fakeFileFeedback });

    expect(fileCalls).toHaveLength(3);
    expect(fileCalls.every((c) => c.source === "backfill")).toBe(true);
    expect(fileCalls.map((c) => c.messageId).sort()).toEqual(
      ["already-filed-msg", "missed-in-outage-msg", "unfiled-msg"].sort(),
    );
    expect(result).toEqual({ scanned: 3, filed: 2, failed: 0 });
  });

  it("returns {scanned:0, filed:0} when FEEDBACK_CHANNEL_ID is unset or the channel can't be fetched", async () => {
    delete process.env.FEEDBACK_CHANNEL_ID;
    const client: DigestClient = { channels: { fetch: async () => null } };
    expect(await runBackfill(client)).toEqual({ scanned: 0, filed: 0, failed: 0 });
  });
});

describe("buildDigestMessage", () => {
  it("renders the split counts, the open total, and the backfill result, with no 17-20 digit run", () => {
    const message = buildDigestMessage({
      forum: 3,
      reaction: 1,
      backfill: 1,
      openCount: 9,
      backfillResult: { scanned: 4, filed: 1, failed: 0 },
    });

    expect(message).toContain("5"); // total filed (3+1+1)
    expect(message).toContain("3 from the forum");
    expect(message).toContain("1 from Zev's reactions");
    expect(message).toContain("1 from backfill");
    expect(message).toContain("Open total: 9");
    expect(message).toContain("caught 1 missed post(s) out of 4 scanned");

    const digitRuns = message.match(/\d{17,20}/g) ?? [];
    expect(digitRuns).toHaveLength(0);
  });

  it("reports the open total as unavailable when the count is null", () => {
    const message = buildDigestMessage({
      forum: 0,
      reaction: 0,
      backfill: 0,
      openCount: null,
      backfillResult: { scanned: 0, filed: 0, failed: 0 },
    });
    expect(message).toContain("Open total: unavailable");
  });
});

describe("runDigest", () => {
  it("backfills, posts one digest to #ops with allowedMentions parse:[], and sets digest:last_run", async () => {
    process.env.OPS_CHANNEL_ID = "ops-channel-1";
    const kv = new FakeKv();
    const store = createStore(kv);

    const now = Date.now();
    await store.sortedAdd(["feedback", "filed", "forum"], now, "m1");
    await store.sortedAdd(["feedback", "filed", "forum"], now, "m2");
    await store.sortedAdd(["feedback", "filed", "forum"], now, "m3");
    await store.sortedAdd(["feedback", "filed", "reaction"], now, "m4");
    await store.sortedAdd(["feedback", "filed", "backfill"], now, "m5");

    const opsMessages: Array<{ content: string; allowedMentions?: { parse: string[] } }> = [];
    const opsChannel = {
      async send(input: { content: string; allowedMentions?: { parse: string[] } }) {
        opsMessages.push(input);
        return {};
      },
    };
    const forumChannel = {
      threads: {
        async fetchActive() {
          return { threads: new Map() };
        },
        async fetchArchived() {
          return { threads: new Map() };
        },
      },
    };
    const client: DigestClient = {
      channels: {
        fetch: async (id: string) => {
          if (id === "ops-channel-1") return opsChannel as never;
          if (id === "feedback-forum-1") return forumChannel as never;
          return null;
        },
      },
    };

    await runDigest(client, { store, countOpenIssues: async () => 9 });

    expect(opsMessages).toHaveLength(1);
    expect(opsMessages[0].allowedMentions).toEqual({ parse: [] });
    expect(opsMessages[0].content).toContain("3 from the forum");
    expect(opsMessages[0].content).toContain("1 from Zev's reactions");
    expect(opsMessages[0].content).toContain("1 from backfill");
    expect(opsMessages[0].content).toContain("Open total: 9");

    expect(await store.getString(["digest", "last_run"])).toBeTruthy();
  });
});

describe("fileFeedback records each successful filing for the digest (D-01)", () => {
  function createFakeFiledMessage(id: string) {
    return {
      id,
      content: "report text",
      attachments: { size: 0 },
      guild: { id: "guild-1" },
      channel: {
        id: "channel-1",
        name: "log-review",
        isThread: () => false,
        async send() {
          return {};
        },
      },
      author: { id: "author-1", bot: false },
      createdAt: new Date(),
      async react() {},
    } as unknown as FeedbackMessage;
  }

  it("adds a SOURCE:MESSAGE_ID entry to pf:bot:feedback:filed scored by time, and trims entries older than 30 days", async () => {
    const kv = new FakeKv();
    const store = createStore(kv);
    const message = createFakeFiledMessage("msg-filed-1");

    const before = Date.now();
    const result = await fileFeedback(
      { message, source: "forum", labels: ["bug", "user-feedback", "discord-source"] },
      {
        store,
        createIssue: async () => ({
          number: 99,
          html_url: "https://github.com/alexandermayes/parseforge/issues/99",
        }),
        listOpenIssues: async () => [],
      },
    );
    expect(result?.deduped).toBe(false);

    const entries = kv.dumpSortedSet("pf:bot:feedback:filed");
    expect(entries).toHaveLength(1);
    expect(entries[0].member).toBe("forum:msg-filed-1");
    expect(entries[0].score).toBeGreaterThanOrEqual(before);

    // A stale entry older than 30 days is trimmed by the next filing's own call.
    const THIRTY_ONE_DAYS_MS = 31 * 24 * 60 * 60 * 1000;
    await kv.zadd("pf:bot:feedback:filed", {
      score: Date.now() - THIRTY_ONE_DAYS_MS,
      member: "forum:stale-message",
    });
    expect(kv.dumpSortedSet("pf:bot:feedback:filed")).toHaveLength(2);

    const second = createFakeFiledMessage("msg-filed-2");
    await fileFeedback(
      { message: second, source: "reaction", labels: ["bug", "user-feedback", "discord-source"] },
      {
        store,
        createIssue: async () => ({
          number: 100,
          html_url: "https://github.com/alexandermayes/parseforge/issues/100",
        }),
        listOpenIssues: async () => [],
      },
    );

    const afterSecond = kv.dumpSortedSet("pf:bot:feedback:filed");
    expect(afterSecond.some((e) => e.member === "forum:stale-message")).toBe(false);
    expect(afterSecond.some((e) => e.member === "reaction:msg-filed-2")).toBe(true);
  });
});

describe("msUntilNext9amPT (America/Los_Angeles, DST-aware)", () => {
  it("returns 1 hour at 08:00 PT (summer, PDT)", () => {
    expect(msUntilNext9amPT(new Date("2026-07-01T15:00:00.000Z"))).toBe(60 * 60 * 1000);
  });

  it("returns 24 hours at exactly 09:00 PT", () => {
    expect(msUntilNext9amPT(new Date("2026-07-01T16:00:00.000Z"))).toBe(24 * 60 * 60 * 1000);
  });

  it("returns 23 hours at 10:00 PT", () => {
    expect(msUntilNext9amPT(new Date("2026-07-01T17:00:00.000Z"))).toBe(23 * 60 * 60 * 1000);
  });

  it("stays correct on the 2026-11-01 fall-back day (PST, UTC-8)", () => {
    expect(msUntilNext9amPT(new Date("2026-11-01T16:00:00.000Z"))).toBe(60 * 60 * 1000);
  });

  it("stays correct on the 2027-03-14 spring-forward day (PDT, UTC-7)", () => {
    expect(msUntilNext9amPT(new Date("2027-03-14T15:00:00.000Z"))).toBe(60 * 60 * 1000);
  });
});
