// D-09/D-10 hardening: name-free public issues, claim-once filing, and the
// soft-gate on missing config. Extends the Task 2 tracer's fakes — never
// hits real Discord, GitHub or Upstash.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));

import { logEvent } from "./util/log.js";
import {
  fileFeedback,
  handleMessageCreate,
  type FeedbackMessage,
} from "./feedback.js";
import { GitHubError } from "./util/github.js";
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
  vi.mocked(logEvent).mockClear();
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  vi.restoreAllMocks();
});

// ─── Minimal in-memory KvClient fake (honours nx/px/ex) — same shape as
// the Task 2 tracer's fake, duplicated here per the plan's own note to keep
// shared fakes inside test files rather than src/. ──────────────────────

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

  /** Test-only introspection: every raw key this fake ever stored a value under. */
  allKeys(): string[] {
    return [...this.strings.keys(), ...this.hashes.keys()];
  }

  /** Test-only introspection: every key's stored content, serialized to a string. */
  dumpValue(key: string): string {
    const stringEntry = this.strings.get(key);
    if (stringEntry) return stringEntry.value;
    const hashEntry = this.hashes.get(key);
    return hashEntry ? JSON.stringify(hashEntry) : "";
  }
}

function createFakeThread(name: string, parentId: string, id: string) {
  const sentMessages: string[] = [];
  const thread = {
    id,
    parentId,
    name,
    isThread: () => true,
    async send(input: { content: string }) {
      sentMessages.push(input.content);
      return {};
    },
    async setName() {
      // not exercised by these tests
    },
  };
  return { thread, sentMessages };
}

interface FakeAuthor {
  id: string;
  bot?: boolean;
  tag?: string;
  username?: string;
  globalName?: string;
}

function createFakeStarterMessage(
  thread: ReturnType<typeof createFakeThread>["thread"],
  author: FakeAuthor,
  content: string,
  guildId = "999999999999999999",
) {
  const message = {
    id: thread.id,
    content,
    attachments: { size: 0 },
    guild: { id: guildId },
    channel: thread,
    author,
    createdAt: new Date("2026-09-29T00:00:00.000Z"),
    member: { displayName: "Bobby" }, // never read by feedback.ts — present to prove it
    async react() {
      // not exercised by these tests
    },
  };
  return message;
}

function fakeCreateIssueFactory(
  createdIssues: Array<{ title: string; body: string; labels: string[] }>,
  issueNumber = 42,
) {
  return async (input: { title: string; body: string; labels: string[] }) => {
    createdIssues.push(input);
    return {
      number: issueNumber,
      html_url: `https://github.com/alexandermayes/parseforge/issues/${issueNumber}`,
    };
  };
}

const FORBIDDEN_TEXT = [
  "123456789012345678", // author id
  "raider_bob", // username
  "Bob the Raider", // global name
  "Bobby", // member display name
  "234567890123456789", // user-mention id
  "345678901234567890", // role-mention id
  "456789012345678901", // channel-mention id
  "@everyone",
  "@here",
  "@octocat",
];

describe("feedback hardening (D-09/D-10)", () => {
  it("never lets the author's identity or a mention token reach the built issue", async () => {
    const store = createStore(new FakeKv());
    const { thread } = createFakeThread("Bug report", FEEDBACK_CHANNEL_ID, "888888888888888888");
    const message = createFakeStarterMessage(
      thread,
      {
        id: "123456789012345678",
        bot: false,
        tag: "raider_bob#0001",
        username: "raider_bob",
        globalName: "Bob the Raider",
      },
      "<@234567890123456789> and <@!234567890123456789> said <@&345678901234567890> in <#456789012345678901> @everyone @here ping @octocat",
    );

    const createdIssues: Array<{ title: string; body: string; labels: string[] }> = [];
    const result = await fileFeedback(
      { message: message as unknown as FeedbackMessage, source: "forum", labels: ["bug", "user-feedback", "discord-source"] },
      { store, createIssue: fakeCreateIssueFactory(createdIssues) },
    );

    expect(result?.deduped).toBe(false);
    expect(createdIssues).toHaveLength(1);
    const [issue] = createdIssues;
    const combined = `${issue.title}\n${issue.body}\n${issue.labels.join(",")}`;

    for (const forbidden of FORBIDDEN_TEXT) {
      expect(combined).not.toContain(forbidden);
    }
    expect(combined).toContain("@member");
    expect(combined).toContain("@role");
    expect(combined).toContain("#channel");

    // Every 17-20 digit run in the body must live inside the Discord link line.
    const bodyLines = issue.body.split("\n");
    const linkLine = bodyLines.find((line) => line.includes("Discord link"));
    expect(linkLine).toBeDefined();
    const allRuns = issue.body.match(/\d{17,20}/g) ?? [];
    const linkRuns = linkLine?.match(/\d{17,20}/g) ?? [];
    expect(allRuns.sort()).toEqual(linkRuns.sort());
  });

  it("stores the author id only under the private reporter key, and never logs it", async () => {
    const kv = new FakeKv();
    const store = createStore(kv);
    const { thread } = createFakeThread("Bug report", FEEDBACK_CHANNEL_ID, "888888888888888888");
    const message = createFakeStarterMessage(
      thread,
      { id: "123456789012345678", bot: false, tag: "raider_bob#0001", username: "raider_bob" },
      "plain report text",
    );

    const createdIssues: Array<{ title: string; body: string; labels: string[] }> = [];
    await fileFeedback(
      { message: message as unknown as FeedbackMessage, source: "forum", labels: ["bug"] },
      { store, createIssue: fakeCreateIssueFactory(createdIssues) },
    );

    const reporterKey = "pf:bot:feedback:reporter:888888888888888888";
    expect(kv.allKeys()).toContain(reporterKey);
    for (const key of kv.allKeys()) {
      if (key === reporterKey) continue;
      expect(kv.dumpValue(key)).not.toContain("123456789012345678");
    }

    for (const call of vi.mocked(logEvent).mock.calls) {
      const serialized = JSON.stringify(call);
      expect(serialized).not.toContain("123456789012345678");
      expect(serialized).not.toContain("raider_bob");
    }
  });

  it("files exactly one issue when two calls race for the same message", async () => {
    const store = createStore(new FakeKv());
    const { thread } = createFakeThread("Bug report", FEEDBACK_CHANNEL_ID, "888888888888888888");
    const message = createFakeStarterMessage(
      thread,
      { id: "123456789012345678", bot: false },
      "raced report",
    );

    const createdIssues: Array<{ title: string; body: string; labels: string[] }> = [];
    const deps = { store, createIssue: fakeCreateIssueFactory(createdIssues) };
    const input = { message: message as unknown as FeedbackMessage, source: "forum", labels: ["bug"] };

    const [first, second] = await Promise.all([fileFeedback(input, deps), fileFeedback(input, deps)]);

    expect(createdIssues).toHaveLength(1);
    const results = [first, second];
    const filed = results.filter((r) => r?.deduped === false);
    const skipped = results.filter((r) => r?.inFlight === true);
    expect(filed).toHaveLength(1);
    expect(skipped).toHaveLength(1);
  });

  it("releases the claim and logs the status (never the token) when GitHub rejects the issue", async () => {
    const store = createStore(new FakeKv());
    const { thread } = createFakeThread("Bug report", FEEDBACK_CHANNEL_ID, "888888888888888888");
    const message = createFakeStarterMessage(
      thread,
      { id: "123456789012345678", bot: false },
      "failing report",
    );

    const failingCreateIssue = async () => {
      throw new GitHubError(422, "Validation Failed");
    };

    const result = await fileFeedback(
      { message: message as unknown as FeedbackMessage, source: "forum", labels: ["bug"] },
      { store, createIssue: failingCreateIssue },
    );

    expect(result).toBeNull();
    expect(await store.getFeedback(message.id)).toBeNull();

    const errorCalls = vi
      .mocked(logEvent)
      .mock.calls.filter(([event]) => event === "feedback_error");
    expect(errorCalls).toHaveLength(1);
    expect(errorCalls[0][1]).toMatchObject({ stage: "create_issue", status: 422 });
    expect(JSON.stringify(errorCalls[0])).not.toContain("test-token");

    // The claim was released — a later call can file successfully.
    const createdIssues: Array<{ title: string; body: string; labels: string[] }> = [];
    const retry = await fileFeedback(
      { message: message as unknown as FeedbackMessage, source: "forum", labels: ["bug"] },
      { store, createIssue: fakeCreateIssueFactory(createdIssues) },
    );
    expect(retry?.deduped).toBe(false);
    expect(createdIssues).toHaveLength(1);
  });

  it("stays up and logs config_missing exactly once across two calls when unconfigured", async () => {
    delete process.env.GITHUB_TOKEN;

    const { thread } = createFakeThread("Bug report", FEEDBACK_CHANNEL_ID, "888888888888888888");
    const message = createFakeStarterMessage(
      thread,
      { id: "123456789012345678", bot: false },
      "unconfigured report",
    );

    await expect(
      handleMessageCreate(message as unknown as FeedbackMessage),
    ).resolves.toBeUndefined();
    await expect(
      handleMessageCreate(message as unknown as FeedbackMessage),
    ).resolves.toBeUndefined();

    const configMissingCalls = vi
      .mocked(logEvent)
      .mock.calls.filter(([event]) => event === "config_missing");
    expect(configMissingCalls).toHaveLength(1);
  });
});
