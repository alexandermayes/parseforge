// End-to-end tracer (D-03): a #feedback forum post becomes exactly one
// name-free GitHub issue, and its closure comes back to the thread as one
// reply + one rename. Every dependency (store, GitHub, Discord) is a fake —
// this file must never hit real Discord, GitHub or Upstash endpoints.

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { handleMessageCreate, type FeedbackMessage } from "./feedback.js";
import { runClosureSweep } from "./closures.js";
import { createIssue, type RecentIssue } from "./util/github.js";
import { createStore, type KvClient } from "./util/store.js";

const FEEDBACK_CHANNEL_ID = "channel-feedback-1";

const ENV_KEYS = [
  "FEEDBACK_CHANNEL_ID",
  "GITHUB_TOKEN",
  "GITHUB_REPO",
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
] as const;
const savedEnv: Partial<Record<string, string>> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  process.env.FEEDBACK_CHANNEL_ID = FEEDBACK_CHANNEL_ID;
  process.env.GITHUB_TOKEN = "test-token";
  process.env.GITHUB_REPO = "alexandermayes/parseforge";
  process.env.KV_REST_API_URL = "https://fake-redis.example";
  process.env.KV_REST_API_TOKEN = "fake-redis-token";
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

// ─── In-memory fake implementing KvClient (honours nx/px/ex) ───────────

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

// ─── Fake fetch routing by method + URL (GitHub REST) ──────────────────

interface FakeGithubState {
  createdIssues: Array<{ title: string; body: string; labels: string[] }>;
  issueNumber: number;
  closedIssues: RecentIssue[];
}

function makeFakeFetch(state: FakeGithubState): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";

    if (method === "POST" && url.endsWith("/issues")) {
      const body = JSON.parse(String(init?.body)) as {
        title: string;
        body: string;
        labels: string[];
      };
      state.createdIssues.push(body);
      return new Response(
        JSON.stringify({
          number: state.issueNumber,
          html_url: `https://github.com/alexandermayes/parseforge/issues/${state.issueNumber}`,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    }

    if (method === "GET" && url.includes("/issues?")) {
      const wantsClosed = url.includes("state=closed");
      return new Response(JSON.stringify(wantsClosed ? state.closedIssues : []), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ message: "not found" }), { status: 404 });
  }) as unknown as typeof fetch;
}

// ─── Fake Discord forum thread + starter message ────────────────────────

function createFakeThread(name: string, parentId: string) {
  const sentMessages: string[] = [];
  const renames: string[] = [];
  const thread = {
    id: "thread-1",
    parentId,
    name,
    isThread: () => true,
    async send(input: { content: string; allowedMentions?: { parse: string[] } }) {
      sentMessages.push(input.content);
      return {};
    },
    async setName(newName: string) {
      renames.push(newName);
      thread.name = newName;
    },
  };
  return { thread, sentMessages, renames };
}

function createFakeStarterMessage(thread: ReturnType<typeof createFakeThread>["thread"]) {
  const reactions: string[] = [];
  const message = {
    id: thread.id, // a forum post's starter message id === its thread's channel id
    content: "",
    attachments: { size: 0 },
    guild: { id: "guild-1" },
    channel: thread,
    author: { id: "reporter-1", bot: false },
    createdAt: new Date("2026-09-29T00:00:00.000Z"),
    async react(emoji: string) {
      reactions.push(emoji);
    },
  };
  return { message, reactions };
}

function createFakeClient(thread: ReturnType<typeof createFakeThread>["thread"]) {
  return {
    channels: {
      fetch: async (id: string) => (id === thread.id ? thread : null),
    },
  };
}

describe("feedback loop tracer (D-03)", () => {
  it("files exactly one name-free GitHub issue from a forum post and replies in the thread", async () => {
    const store = createStore(new FakeKv());
    const { thread, sentMessages } = createFakeThread(
      "Healer tab shows 0 HPS",
      FEEDBACK_CHANNEL_ID,
    );
    const { message } = createFakeStarterMessage(thread);

    const githubState: FakeGithubState = { createdIssues: [], issueNumber: 42, closedIssues: [] };
    const fetchImpl = makeFakeFetch(githubState);
    const fakeCreateIssue = (input: { title: string; body: string; labels: string[] }) =>
      createIssue(input, fetchImpl);

    await handleMessageCreate(message as unknown as FeedbackMessage, {
      store,
      createIssue: fakeCreateIssue,
    });

    expect(githubState.createdIssues).toHaveLength(1);
    const [issue] = githubState.createdIssues;
    expect(issue.labels).toEqual(["bug", "user-feedback", "discord-source"]);
    expect(issue.title).toBe("Healer tab shows 0 HPS");
    expect(issue.body).toContain("a Discord member");
    expect(issue.body).toContain(
      `https://discord.com/channels/guild-1/${thread.id}/${message.id}`,
    );

    const record = await store.getFeedback(message.id);
    expect(record?.issue_number).toBe(42);
    expect(record?.channel_id).toBe(thread.id);
    expect(record?.guild_id).toBe("guild-1");
    expect(record?.source).toBe("forum");
    expect(record?.kind).toBe("bug");
    expect(record?.closure_announced_at).toBeFalsy();

    expect(await store.getMessageIdForIssue(42)).toBe(message.id);
    expect(await store.getReporter(message.id)).toBe("reporter-1");

    expect(sentMessages).toHaveLength(1);
    expect(sentMessages[0]).toContain(
      "https://github.com/alexandermayes/parseforge/issues/42",
    );
  });

  it("does not file a second issue or reply again for the same message", async () => {
    const store = createStore(new FakeKv());
    const { thread, sentMessages } = createFakeThread(
      "Healer tab shows 0 HPS",
      FEEDBACK_CHANNEL_ID,
    );
    const { message } = createFakeStarterMessage(thread);

    const githubState: FakeGithubState = { createdIssues: [], issueNumber: 42, closedIssues: [] };
    const fetchImpl = makeFakeFetch(githubState);
    const fakeCreateIssue = (input: { title: string; body: string; labels: string[] }) =>
      createIssue(input, fetchImpl);
    const deps = { store, createIssue: fakeCreateIssue };

    await handleMessageCreate(message as unknown as FeedbackMessage, deps);
    await handleMessageCreate(message as unknown as FeedbackMessage, deps);

    expect(githubState.createdIssues).toHaveLength(1);
    expect(sentMessages).toHaveLength(1);
  });

  it("announces a closure exactly once and renames the thread; a second sweep is a no-op", async () => {
    const store = createStore(new FakeKv());
    const { thread, sentMessages, renames } = createFakeThread(
      "Healer tab shows 0 HPS",
      FEEDBACK_CHANNEL_ID,
    );
    const { message } = createFakeStarterMessage(thread);

    const githubState: FakeGithubState = { createdIssues: [], issueNumber: 42, closedIssues: [] };
    const fetchImpl = makeFakeFetch(githubState);
    const fakeCreateIssue = (input: { title: string; body: string; labels: string[] }) =>
      createIssue(input, fetchImpl);

    await handleMessageCreate(message as unknown as FeedbackMessage, {
      store,
      createIssue: fakeCreateIssue,
    });
    expect(sentMessages).toHaveLength(1);

    const closedIssue: RecentIssue = {
      number: 42,
      html_url: "https://github.com/alexandermayes/parseforge/issues/42",
      state: "closed",
      state_reason: "completed",
      labels: ["bug", "user-feedback", "discord-source"],
    };
    githubState.closedIssues = [closedIssue];
    const fakeListRecentIssues = async (state: "open" | "closed") =>
      state === "closed" ? githubState.closedIssues : [];

    const client = createFakeClient(thread);

    await runClosureSweep(client, { store, listRecentIssues: fakeListRecentIssues });

    expect(sentMessages).toHaveLength(2);
    expect(sentMessages[1]).toContain(
      "https://github.com/alexandermayes/parseforge/issues/42",
    );
    expect(thread.name).toBe("(FIXED) Healer tab shows 0 HPS");
    expect(renames).toHaveLength(1);

    const record = await store.getFeedback(message.id);
    expect(record?.closure_announced_at).toBeTruthy();

    // Second sweep: idempotent — nothing sent, nothing renamed.
    await runClosureSweep(client, { store, listRecentIssues: fakeListRecentIssues });
    expect(sentMessages).toHaveLength(2);
    expect(renames).toHaveLength(1);
  });
});
