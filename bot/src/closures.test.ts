// D-11/D-12 closure lifecycle: a quoted resolution note, the reopen path,
// and the private #ops fix nudge with reporter retention. Extends the
// Task 1 tracer's fakes — never hits real Discord, GitHub or Upstash.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));

import { logEvent } from "./util/log.js";
import {
  buildCloseMessage,
  buildFixNudge,
  buildReopenMessage,
  fetchResolutionNote,
  runClosureSweep,
  type ClosureChannel,
  type ClosureClient,
} from "./closures.js";
import type { IssueComment, RecentIssue } from "./util/github.js";
import { createStore, type KvClient } from "./util/store.js";

const ENV_KEYS = ["GITHUB_TOKEN", "GITHUB_REPO", "KV_REST_API_URL", "KV_REST_API_TOKEN", "OPS_CHANNEL_ID"] as const;
const savedEnv: Partial<Record<string, string>> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  process.env.GITHUB_TOKEN = "test-token";
  process.env.GITHUB_REPO = "alexandermayes/parseforge";
  process.env.KV_REST_API_URL = "https://fake-redis.example";
  process.env.KV_REST_API_TOKEN = "fake-redis-token";
  delete process.env.OPS_CHANNEL_ID;
  vi.mocked(logEvent).mockClear();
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

// ─── Fake Discord thread + ops channel ─────────────────────────────────

function createFakeThread(name: string, id: string) {
  const sentMessages: Array<{ content: string; allowedMentions?: { parse: string[] } }> = [];
  const renames: string[] = [];
  const thread = {
    id,
    name,
    isThread: () => true,
    async send(input: { content: string; allowedMentions?: { parse: string[] } }) {
      sentMessages.push(input);
      return {};
    },
    async setName(newName: string) {
      renames.push(newName);
      thread.name = newName;
    },
  };
  return { thread, sentMessages, renames };
}

function createFakeOpsChannel(id: string) {
  const sentMessages: Array<{ content: string; allowedMentions?: { parse: string[] } }> = [];
  const channel = {
    id,
    isThread: () => false,
    async send(input: { content: string; allowedMentions?: { parse: string[] } }) {
      sentMessages.push(input);
      return {};
    },
    async setName() {
      // not exercised — ops channel is never a thread
    },
  };
  return { channel, sentMessages };
}

function createFakeClient(channels: Record<string, ClosureChannel>): ClosureClient {
  return {
    channels: {
      fetch: async (id: string) => channels[id] ?? null,
    },
  };
}

async function seedFiledIssue(
  kv: KvClient,
  input: {
    messageId: string;
    issueNumber: number;
    kind: "bug" | "feature";
    channelId: string;
    guildId: string;
    reporterId?: string | null;
  },
) {
  const store = createStore(kv);
  await store.recordFeedback(input.messageId, {
    issue_number: input.issueNumber,
    channel_id: input.channelId,
    guild_id: input.guildId,
    source: "forum",
    kind: input.kind,
    filed_at: new Date("2026-09-30T00:00:00.000Z").toISOString(),
    closure_announced_at: null,
  });
  if (input.reporterId) {
    await store.setReporter(input.messageId, input.reporterId);
  }
  return store;
}

const baseIssue = (overrides: Partial<RecentIssue> = {}): RecentIssue => ({
  number: 42,
  html_url: "https://github.com/alexandermayes/parseforge/issues/42",
  state: "closed",
  state_reason: "completed",
  labels: ["bug", "user-feedback", "discord-source"],
  ...overrides,
});

describe("fetchResolutionNote (D-11)", () => {
  it("quotes the newest OWNER comment, sanitised and capped at 600 characters", async () => {
    const longBody = "x".repeat(650);
    const comments: IssueComment[] = [
      { body: "an earlier note", author_association: "OWNER", created_at: "2026-09-30T00:00:00Z" },
      { body: longBody, author_association: "OWNER", created_at: "2026-09-30T01:00:00Z" },
    ];
    const note = await fetchResolutionNote(42, { listIssueComments: async () => comments });
    expect(note).not.toBeNull();
    expect(note!.length).toBe(600);
    expect(note!.endsWith("…")).toBe(true);
  });

  it("skips a NONE/CONTRIBUTOR author and the bot's own duplicate notice, falling back to the next eligible comment", async () => {
    const comments: IssueComment[] = [
      { body: "eligible owner note", author_association: "OWNER", created_at: "2026-09-30T00:00:00Z" },
      {
        body: "Possible duplicate of #7 — flagged automatically by the ParseForge Discord bot. Close as duplicate if confirmed.",
        author_association: "OWNER",
        created_at: "2026-09-30T01:00:00Z",
      },
      { body: "random passerby comment", author_association: "NONE", created_at: "2026-09-30T02:00:00Z" },
    ];
    const note = await fetchResolutionNote(42, { listIssueComments: async () => comments });
    expect(note).toBe("eligible owner note");
  });

  it("returns null when nothing qualifies", async () => {
    const comments: IssueComment[] = [
      { body: "drive-by comment", author_association: "CONTRIBUTOR", created_at: "2026-09-30T00:00:00Z" },
    ];
    const note = await fetchResolutionNote(42, { listIssueComments: async () => comments });
    expect(note).toBeNull();
  });
});

describe("buildCloseMessage quotes the resolution note (D-11)", () => {
  it("appends the note as '> ' lines under the Fixed line", () => {
    const message = buildCloseMessage(baseIssue(), "line one\nline two");
    expect(message).toContain("✅ Fixed");
    expect(message).toContain("> line one");
    expect(message).toContain("> line two");
  });

  it("omits the quote block when there's no note", () => {
    const message = buildCloseMessage(baseIssue(), null);
    expect(message).not.toContain(">");
  });
});

describe("reopen path (D-11)", () => {
  it("posts the reopen message once, strips the (FIXED) prefix, clears closure_announced_at, and a later close announces again", async () => {
    const kv = new FakeKv();
    const store = await seedFiledIssue(kv, {
      messageId: "msg-1",
      issueNumber: 42,
      kind: "bug",
      channelId: "thread-1",
      guildId: "guild-1",
      reporterId: "reporter-1",
    });
    await store.markClosureAnnounced("msg-1", "2026-09-30T00:00:00.000Z");

    const { thread, sentMessages, renames } = createFakeThread("(FIXED) Healer tab bug", "thread-1");
    const client = createFakeClient({ "thread-1": thread as unknown as ClosureChannel });

    const openIssue = baseIssue({ state: "open", state_reason: null });
    const listRecentIssues = async (state: "open" | "closed") =>
      state === "open" ? [openIssue] : [];

    await runClosureSweep(client, { store, listRecentIssues });

    expect(sentMessages).toHaveLength(1);
    expect(sentMessages[0].content).toBe("🔄 Reopened — Zev reopened #42: https://github.com/alexandermayes/parseforge/issues/42");
    expect(thread.name).toBe("Healer tab bug");
    expect(renames).toHaveLength(1);

    const record = await store.getFeedback("msg-1");
    expect(record?.closure_announced_at).toBeFalsy();

    // A second sweep while still open is a no-op (not previously announced).
    await runClosureSweep(client, { store, listRecentIssues });
    expect(sentMessages).toHaveLength(1);

    // A later close announces again (fresh closure_announced_at).
    const closedAgain = baseIssue({ state: "closed", state_reason: "completed" });
    const listAfterClose = async (state: "open" | "closed") =>
      state === "closed" ? [closedAgain] : [];
    await runClosureSweep(client, { store, listRecentIssues: listAfterClose });

    const fixedMessage = sentMessages.find((m) => m.content.includes("✅ Fixed"));
    expect(fixedMessage).toBeDefined();
    expect(thread.name).toBe("(FIXED) Healer tab bug");
  });

  it("matches buildReopenMessage's exact copy", () => {
    expect(buildReopenMessage(baseIssue())).toBe(
      "🔄 Reopened — Zev reopened #42: https://github.com/alexandermayes/parseforge/issues/42",
    );
  });
});

describe("the private #ops fix nudge and reporter retention (D-12)", () => {
  it("sends one nudge to OPS_CHANNEL_ID naming the reporter, then deletes the reporter key", async () => {
    process.env.OPS_CHANNEL_ID = "ops-channel-1";
    const kv = new FakeKv();
    const store = await seedFiledIssue(kv, {
      messageId: "msg-1",
      issueNumber: 42,
      kind: "bug",
      channelId: "thread-1",
      guildId: "guild-1",
      reporterId: "reporter-999",
    });

    const { thread } = createFakeThread("Healer tab bug", "thread-1");
    const { channel: ops, sentMessages: opsMessages } = createFakeOpsChannel("ops-channel-1");
    const client = createFakeClient({
      "thread-1": thread as unknown as ClosureChannel,
      "ops-channel-1": ops as unknown as ClosureChannel,
    });

    const listRecentIssues = async (state: "open" | "closed") =>
      state === "closed" ? [baseIssue()] : [];

    await runClosureSweep(client, { store, listRecentIssues });

    expect(opsMessages).toHaveLength(1);
    expect(opsMessages[0].content).toContain("Issue #42 fixed");
    expect(opsMessages[0].content).toContain("<@reporter-999>");
    expect(opsMessages[0].content).toContain("Grant Bug Hunter?");
    expect(opsMessages[0].content).toContain("#changelog");
    expect(opsMessages[0].allowedMentions).toEqual({ parse: [] });

    expect(await store.getReporter("msg-1")).toBeNull();

    const nudgeLogs = vi.mocked(logEvent).mock.calls.filter(([event]) => event === "fix_nudge_sent");
    expect(nudgeLogs).toHaveLength(1);
    expect(nudgeLogs[0][1]).toMatchObject({ reporter: "known" });
  });

  it("says the reporter is no longer on record when there is none", async () => {
    process.env.OPS_CHANNEL_ID = "ops-channel-1";
    const kv = new FakeKv();
    const store = await seedFiledIssue(kv, {
      messageId: "msg-1",
      issueNumber: 42,
      kind: "bug",
      channelId: "thread-1",
      guildId: "guild-1",
    });

    const { thread } = createFakeThread("Healer tab bug", "thread-1");
    const { channel: ops, sentMessages: opsMessages } = createFakeOpsChannel("ops-channel-1");
    const client = createFakeClient({
      "thread-1": thread as unknown as ClosureChannel,
      "ops-channel-1": ops as unknown as ClosureChannel,
    });

    const listRecentIssues = async (state: "open" | "closed") =>
      state === "closed" ? [baseIssue()] : [];

    await runClosureSweep(client, { store, listRecentIssues });

    expect(opsMessages).toHaveLength(1);
    expect(opsMessages[0].content).toContain("the reporter is no longer on record");

    const nudgeLogs = vi.mocked(logEvent).mock.calls.filter(([event]) => event === "fix_nudge_sent");
    expect(nudgeLogs[0][1]).toMatchObject({ reporter: "unknown" });
  });

  it("sends no nudge for a shipped feature or a not-planned close, and still deletes the reporter key", async () => {
    process.env.OPS_CHANNEL_ID = "ops-channel-1";
    const kv = new FakeKv();
    const store = await seedFiledIssue(kv, {
      messageId: "msg-feature",
      issueNumber: 50,
      kind: "feature",
      channelId: "thread-feature",
      guildId: "guild-1",
      reporterId: "reporter-1",
    });
    await seedFiledIssue(kv, {
      messageId: "msg-not-planned",
      issueNumber: 51,
      kind: "bug",
      channelId: "thread-not-planned",
      guildId: "guild-1",
      reporterId: "reporter-2",
    });

    const { thread: featureThread } = createFakeThread("Feature thread", "thread-feature");
    const { thread: notPlannedThread } = createFakeThread("Not planned thread", "thread-not-planned");
    const { channel: ops, sentMessages: opsMessages } = createFakeOpsChannel("ops-channel-1");
    const client = createFakeClient({
      "thread-feature": featureThread as unknown as ClosureChannel,
      "thread-not-planned": notPlannedThread as unknown as ClosureChannel,
      "ops-channel-1": ops as unknown as ClosureChannel,
    });

    const shippedFeature = baseIssue({
      number: 50,
      html_url: "https://github.com/alexandermayes/parseforge/issues/50",
      labels: ["enhancement", "user-feedback", "discord-source"],
      state_reason: "completed",
    });
    const notPlannedBug = baseIssue({
      number: 51,
      html_url: "https://github.com/alexandermayes/parseforge/issues/51",
      state_reason: "not_planned",
    });
    const listRecentIssues = async (state: "open" | "closed") =>
      state === "closed" ? [shippedFeature, notPlannedBug] : [];

    await runClosureSweep(client, { store, listRecentIssues });

    expect(opsMessages).toHaveLength(0);
    expect(await store.getReporter("msg-feature")).toBeNull();
    expect(await store.getReporter("msg-not-planned")).toBeNull();
  });

  it("logs config_missing for capability ops and still announces in the thread when OPS_CHANNEL_ID is unset", async () => {
    delete process.env.OPS_CHANNEL_ID;
    const kv = new FakeKv();
    const store = await seedFiledIssue(kv, {
      messageId: "msg-1",
      issueNumber: 42,
      kind: "bug",
      channelId: "thread-1",
      guildId: "guild-1",
      reporterId: "reporter-1",
    });

    const { thread, sentMessages } = createFakeThread("Healer tab bug", "thread-1");
    const client = createFakeClient({ "thread-1": thread as unknown as ClosureChannel });

    const listRecentIssues = async (state: "open" | "closed") =>
      state === "closed" ? [baseIssue()] : [];

    await runClosureSweep(client, { store, listRecentIssues });

    expect(sentMessages).toHaveLength(1);
    expect(sentMessages[0].content).toContain("✅ Fixed");

    const missingLogs = vi
      .mocked(logEvent)
      .mock.calls.filter(([event]) => event === "config_missing");
    expect(missingLogs).toHaveLength(1);
    expect(missingLogs[0][1]).toMatchObject({ capability: "ops" });
  });
});

describe("safety: no role mutation, no changelog channel, single nudge copy (D-12)", () => {
  it("buildFixNudge matches the exact D-12 copy shape", () => {
    const text = buildFixNudge({
      issue: baseIssue(),
      threadLink: "https://discord.com/channels/g/c/m",
      reporterId: "123",
    });
    expect(text).toBe(
      "Issue #42 fixed — reported by <@123> (thread: https://discord.com/channels/g/c/m). Grant Bug Hunter? Mention it in #changelog?",
    );
  });
});
