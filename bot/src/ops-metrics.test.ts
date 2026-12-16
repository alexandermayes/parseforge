// OPS-01 (D-measurement): the bot's only measurement channel is one flat JSON
// log line per event on stdout. These tests drive the real handlers against
// fakes and read the REAL logEvent output (console.log), proving each member-
// or ops-facing action emits exactly one low-cardinality line and that no
// line ever carries a Discord id or free text. Never hits real services.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleMessageCreate, type FeedbackMessage } from "./feedback.js";
import { runClosureSweep } from "./closures.js";
import { runDigest, type DigestClient } from "./digest.js";
import { handleHelp, type HelpInteraction } from "./help.js";
import { askClaude } from "./util/anthropic.js";
import { logEvent } from "./util/log.js";
import { createStore, type KvClient } from "./util/store.js";
import type { RecentIssue } from "./util/github.js";

const FEEDBACK_CHANNEL_ID = "channel-feedback-1";
const ENV_KEYS = [
  "FEEDBACK_CHANNEL_ID",
  "OPS_CHANNEL_ID",
  "GITHUB_TOKEN",
  "GITHUB_REPO",
  "ANTHROPIC_API_KEY",
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
] as const;
const savedEnv: Partial<Record<string, string>> = {};

let lines: string[] = [];
let logSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  process.env.FEEDBACK_CHANNEL_ID = FEEDBACK_CHANNEL_ID;
  process.env.OPS_CHANNEL_ID = "ops-channel-1";
  process.env.GITHUB_TOKEN = "test-token";
  process.env.GITHUB_REPO = "alexandermayes/parseforge";
  process.env.KV_REST_API_URL = "https://fake-redis.example";
  process.env.KV_REST_API_TOKEN = "fake-redis-token";
  delete process.env.ANTHROPIC_API_KEY;
  lines = [];
  logSpy = vi.spyOn(console, "log").mockImplementation((line: unknown) => {
    lines.push(String(line));
  });
});

afterEach(() => {
  logSpy.mockRestore();
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

function events(name: string): Array<Record<string, unknown>> {
  return lines
    .map((l) => JSON.parse(l) as Record<string, unknown>)
    .filter((o) => o.metric === name);
}

function assertAllLinesFlatAndAnonymous(): void {
  expect(lines.length).toBeGreaterThan(0);
  for (const line of lines) {
    const obj = JSON.parse(line) as Record<string, unknown>;
    expect(typeof obj.metric).toBe("string");
    for (const v of Object.values(obj)) {
      expect(["string", "number", "boolean"].includes(typeof v) || v === null).toBe(true);
    }
    // No Discord snowflake (17-20 digits) and none of the test's free text.
    expect(line).not.toMatch(/\d{17,20}/);
    expect(line).not.toContain("reporter-1");
    expect(line).not.toContain("secret question");
  }
}

class FakeKv implements KvClient {
  private strings = new Map<string, { value: string; expiresAt?: number }>();
  private hashes = new Map<string, Record<string, string>>();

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


// ─── logEvent contract ──────────────────────────────────────────────────

describe("logEvent (OPS-01 sink)", () => {
  it("writes exactly one parseable JSON line with the event under `metric`", () => {
    logEvent("unit_probe", { a: 1, ok: true });
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toEqual({ metric: "unit_probe", a: 1, ok: true });
  });

  it("never throws, even when console.log itself throws", () => {
    logSpy.mockImplementation(() => {
      throw new Error("stdout closed");
    });
    expect(() => logEvent("unit_probe", {})).not.toThrow();
  });
});

// ─── One line per action ────────────────────────────────────────────────

function forumThread() {
  const sent: string[] = [];
  const thread = {
    id: "thread-1",
    parentId: FEEDBACK_CHANNEL_ID,
    name: "Healer tab shows 0 HPS",
    isThread: () => true,
    async send(input: { content: string }) {
      sent.push(input.content);
      return {};
    },
    async setName(n: string) {
      thread.name = n;
    },
  };
  const message = {
    id: thread.id,
    content: "",
    attachments: { size: 0 },
    guild: { id: "guild-1" },
    channel: thread,
    author: { id: "reporter-1", bot: false },
    createdAt: new Date("2026-09-29T00:00:00.000Z"),
    async react() {},
  };
  return { thread, message, sent };
}

describe("OPS-01: one metric line per bot action", () => {
  it("a forum post filing and its closure each emit exactly one line (feedback_filed, closure_announced); a repeat emits no second filed line", async () => {
    const store = createStore(new FakeKv());
    const { thread, message } = forumThread();
    const createIssue = async () => ({
      number: 42,
      html_url: "https://github.com/alexandermayes/parseforge/issues/42",
    });
    const deps = { store, createIssue };

    await handleMessageCreate(message as unknown as FeedbackMessage, deps);
    await handleMessageCreate(message as unknown as FeedbackMessage, deps);

    const filed = events("feedback_filed");
    expect(filed).toHaveLength(1);
    expect(filed[0]).toMatchObject({ source: "forum", kind: "bug" });

    const closed: RecentIssue = {
      number: 42,
      html_url: "https://github.com/alexandermayes/parseforge/issues/42",
      state: "closed",
      state_reason: "completed",
      labels: ["bug", "user-feedback", "discord-source"],
    } as unknown as RecentIssue;
    const client = { channels: { fetch: async (id: string) => (id === thread.id ? thread : null) } };
    const sweepDeps = {
      store,
      listRecentIssues: async (s: "open" | "closed") => (s === "closed" ? [closed] : []),
    };
    await runClosureSweep(client as never, sweepDeps as never);
    await runClosureSweep(client as never, sweepDeps as never);

    const announced = events("closure_announced");
    expect(announced).toHaveLength(1);
    expect(announced[0]).toMatchObject({ kind: "bug", reason: "completed" });
    assertAllLinesFlatAndAnonymous();
  });

  it("the daily digest emits one backfill_run and one digest_run carrying the counts", async () => {
    const store = createStore(new FakeKv());
    const ops: string[] = [];
    const client: DigestClient = {
      channels: {
        fetch: async (id: string) => {
          if (id === "ops-channel-1") {
            return { async send(i: { content: string }) { ops.push(i.content); return {}; } } as never;
          }
          if (id === FEEDBACK_CHANNEL_ID) {
            return {
              threads: {
                async fetchActive() { return { threads: new Map() }; },
                async fetchArchived() { return { threads: new Map() }; },
              },
            } as never;
          }
          return null;
        },
      },
    };

    await runDigest(client, { store, countOpenIssues: async () => 3 });

    expect(ops).toHaveLength(1);
    expect(events("backfill_run")).toHaveLength(1);
    const digest = events("digest_run");
    expect(digest).toHaveLength(1);
    expect(digest[0]).toMatchObject({ ok: true, forum: 0, reaction: 0, backfill: 0 });
    assertAllLinesFlatAndAnonymous();
  });

  it("/help emits help_answered for a covered answer and help_deferred (with a reason, no question text) for a handoff", async () => {
    const mk = () =>
      ({
        options: { getString: () => "secret question about gruul" },
        guildId: "guild-1",
        channelId: "channel-1",
        deferReply: vi.fn(async () => undefined),
        editReply: vi.fn(async () => undefined),
        fetchReply: vi.fn(async () => ({ id: "reply-1" })),
        client: { channels: { fetch: async () => null } },
      }) as unknown as HelpInteraction;
    const store = createStore(new FakeKv());
    const searchIssues = async () => [];

    await handleHelp(mk(), {
      store,
      searchIssues,
      askClaude: async () => ["COVERAGE: covered", "===ANSWER===", "The Healer tab shows HPS."].join("\n"),
    });
    await handleHelp(mk(), { store, searchIssues, askClaude: async () => null });

    expect(events("help_answered")).toEqual([{ metric: "help_answered", coverage: "covered" }]);
    const deferred = events("help_deferred");
    expect(deferred).toHaveLength(1);
    expect(typeof deferred[0].reason).toBe("string");
    assertAllLinesFlatAndAnonymous();
  });

  it("every Claude call emits one claude_call line with its purpose and outcome (the silent-failure signal)", async () => {
    const mkClient = (resp: unknown, fail = false) => ({
      messages: { create: async () => { if (fail) throw new Error("boom"); return resp; } },
      beta: { messages: { create: async () => { if (fail) throw new Error("boom"); return resp; } } },
    });
    const ok = { stop_reason: "end_turn", content: [{ type: "text", text: "hello" }] };

    expect(await askClaude({ purpose: "help", prompt: "p", maxTokens: 10 }, { client: mkClient(ok) as never })).toBe("hello");
    expect(await askClaude({ purpose: "title", prompt: "p", maxTokens: 10 }, { client: mkClient({ stop_reason: "refusal", content: [] }) as never })).toBeNull();
    expect(await askClaude({ purpose: "help", prompt: "p", maxTokens: 10 }, { client: mkClient(null, true) as never })).toBeNull();
    // No key configured and no injected client => not_configured.
    expect(await askClaude({ purpose: "duplicate_check", prompt: "p", maxTokens: 10 })).toBeNull();

    expect(events("claude_call")).toEqual([
      { metric: "claude_call", purpose: "help", outcome: "ok" },
      { metric: "claude_call", purpose: "title", outcome: "refusal" },
      { metric: "claude_call", purpose: "help", outcome: "error" },
      { metric: "claude_call", purpose: "duplicate_check", outcome: "not_configured" },
    ]);
  });
});
