// Upstash refuses every request once its monthly quota is spent. From 15 to 30
// December 2026 that stopped all feedback, silently. These tests take the store
// down and bring it back around one fake GitHub that remembers its issues.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));

import { runClosureSweep, type ClosureClient } from "./closures.js";
import { runDigest, type DigestClient } from "./digest.js";
import {
  buildIssueBody,
  discordRefFromBody,
  fileFeedback,
  handleReactionAdd,
  type FeedbackMessage,
} from "./feedback.js";
import { BUG_LABELS, DEVELOPER_ROLE_ID, FEATURE_LABELS, PARSEFORGE_GUILD_ID } from "./util/constants.js";
import { GitHubError, type RecentIssue } from "./util/github.js";
import { createStore, type KvClient } from "./util/store.js";

const ENV: Record<string, string> = {
  FEEDBACK_CHANNEL_ID: "forum-1",
  OPS_CHANNEL_ID: "ops-1",
  GITHUB_TOKEN: "test-token",
  GITHUB_REPO: "alexandermayes/parseforge",
  KV_REST_API_URL: "https://fake-redis.example",
  KV_REST_API_TOKEN: "fake-redis-token",
};

beforeEach(() => {
  for (const [key, value] of Object.entries(ENV)) vi.stubEnv(key, value);
});
afterEach(() => vi.unstubAllEnvs());

/** An in-memory Redis with a switch: while `down`, every call fails as Upstash does. */
function createSwitchableStore() {
  const strings = new Map<string, string>();
  const hashes = new Map<string, Record<string, string>>();
  const state = { down: false };
  const kv = {
    get: async (key: string) => strings.get(key) ?? null,
    set: async (key: string, value: string, opts?: { nx?: boolean }) => {
      if (opts?.nx && strings.has(key)) return null;
      strings.set(key, value);
      return "OK";
    },
    del: async (...keys: string[]) => keys.filter((key) => strings.delete(key)).length,
    hgetall: async (key: string) => hashes.get(key) ?? null,
    hset: async (key: string, value: Record<string, unknown>) => {
      const next = { ...hashes.get(key) };
      for (const [field, v] of Object.entries(value)) next[field] = String(v);
      hashes.set(key, next);
      return 1;
    },
    zadd: async () => 1,
    zcount: async () => 0,
    zremrangebyscore: async () => 0,
  };
  const switched = new Proxy(kv, {
    get(target, name) {
      const call = target[name as keyof typeof target] as (...args: unknown[]) => Promise<unknown>;
      return async (...args: unknown[]) => {
        if (state.down) throw new Error("ERR max requests limit exceeded. Limit: 500000");
        return call(...args);
      };
    },
  });
  return { store: createStore(switched as unknown as KvClient), state };
}

/** A GitHub that keeps what it's given, so a later lookup sees an earlier filing. */
function createFakeGithub() {
  const issues: Array<{ number: number; html_url: string; body: string; labels: string[] }> = [];
  const state = { down: false };
  const guard = () => {
    if (state.down) throw new GitHubError(503, "Service Unavailable");
  };
  return {
    issues,
    state,
    deps: {
      askClaude: async () => null,
      listOpenIssues: async () => [],
      createIssue: async (input: { title: string; body: string; labels: string[] }) => {
        guard();
        const number = 100 + issues.length;
        const issue = { number, html_url: `https://github.com/x/y/issues/${number}`, ...input };
        issues.unshift(issue);
        return issue;
      },
      listDiscordIssues: async (page: number) => {
        guard();
        return issues.slice((page - 1) * 100, page * 100);
      },
      replaceIssueLabels: async (number: number, labels: string[]) => {
        guard();
        issues.find((issue) => issue.number === number)!.labels = labels;
      },
    },
  };
}

function createMessage(id: string, content = "the healer tab shows zero HPS") {
  const replies: string[] = [];
  const message: FeedbackMessage = {
    id,
    content,
    attachments: { size: 0 },
    guild: {
      id: PARSEFORGE_GUILD_ID,
      members: {
        fetch: async () => ({ roles: { cache: { has: (role) => role === DEVELOPER_ROLE_ID } } }),
      },
    },
    channel: { id: "log-review", name: "log-review", isThread: () => false, send: async () => ({}) },
    author: { id: "reporter-1" },
    createdAt: new Date("2026-12-30T00:00:00.000Z"),
    react: async () => ({}),
    reply: async (options) => replies.push(options.content),
  };
  return { message, replies };
}

const react = (emoji: string, message: FeedbackMessage, deps: Parameters<typeof handleReactionAdd>[2]) =>
  handleReactionAdd({ emoji: { name: emoji }, message, fetch: async () => ({}) }, { id: "zev" }, deps);

describe("feedback while the store is down", () => {
  it("files a reaction once, says so, and relabels it on the other emoji", async () => {
    const { store, state } = createSwitchableStore();
    const github = createFakeGithub();
    const { message, replies } = createMessage("m1");
    const deps = { ...github.deps, store };
    state.down = true;

    await react("🐛", message, deps);
    await react("🐛", message, deps);
    expect(github.issues).toHaveLength(1);
    expect(replies).toHaveLength(1);
    expect(replies[0]).toContain("tracked as #100");

    await react("💡", message, deps);
    expect(github.issues).toHaveLength(1);
    expect(github.issues[0].labels).toEqual(FEATURE_LABELS);
  });

  it("files one issue when two events arrive together", async () => {
    const { store, state } = createSwitchableStore();
    const github = createFakeGithub();
    const { message } = createMessage("m2");
    state.down = true;

    await Promise.all([1, 2].map(() => react("🐛", message, { ...github.deps, store })));
    expect(github.issues).toHaveLength(1);
  });

  it("doesn't file the same message again once the store is back", async () => {
    const { store, state } = createSwitchableStore();
    const github = createFakeGithub();
    const { message } = createMessage("m3");
    const deps = { ...github.deps, store };

    state.down = true;
    await react("🐛", message, deps);
    state.down = false;
    const again = await fileFeedback({ message, source: "backfill", labels: BUG_LABELS }, deps);

    expect(again).toMatchObject({ issueNumber: 100, deduped: true });
    expect(github.issues).toHaveLength(1);
    expect((await store.getFeedback("m3"))?.issue_number).toBe(100);
  });

  it("files nothing and tells Zev when GitHub is down too", async () => {
    const { store, state } = createSwitchableStore();
    const github = createFakeGithub();
    const { message, replies } = createMessage("m4");
    const deps = { ...github.deps, store };

    state.down = true;
    github.state.down = true;
    await react("🐛", message, deps);
    expect(github.issues).toHaveLength(0);
    expect(replies).toEqual([
      "I couldn't file this on GitHub. Remove your reaction and add it again in a few minutes.",
    ]);

    // The advice has to work: the same reaction files once GitHub answers.
    github.state.down = false;
    await react("🐛", message, deps);
    expect(github.issues).toHaveLength(1);
  });

  it("doesn't guess when neither side can say whether a message was filed", async () => {
    const { store, state } = createSwitchableStore();
    const github = createFakeGithub();
    const { message, replies } = createMessage("m9");
    state.down = true;

    // Creating would work here. Only the lookup fails.
    const listDiscordIssues = async () => {
      throw new GitHubError(502, "Bad Gateway");
    };
    await react("🐛", message, { ...github.deps, listDiscordIssues, store });
    expect(github.issues).toHaveLength(0);
    expect(replies[0]).toContain("couldn't file this");
  });

  it("closes the loop on an issue it filed without the store", async () => {
    const { store, state } = createSwitchableStore();
    const github = createFakeGithub();
    const { message } = createMessage("m5");
    state.down = true;
    await react("🐛", message, { ...github.deps, store });
    state.down = false;

    const posts: Record<string, string[]> = { "log-review": [], "ops-1": [] };
    const client: ClosureClient = {
      channels: {
        fetch: async (id) => ({
          send: async (input) => posts[id].push(input.content),
          setName: async () => ({}),
        }),
      },
    };
    const closed: RecentIssue = { ...github.issues[0], state: "closed", state_reason: "completed" };
    const sweep = () =>
      runClosureSweep(client, {
        store,
        listRecentIssues: async (wanted) => (wanted === "closed" ? [closed] : []),
        listIssueComments: async () => [],
      });

    await sweep();
    await sweep();
    expect(posts["log-review"]).toHaveLength(1);
    expect(posts["log-review"][0]).toContain("#100");
    expect(posts["ops-1"]).toHaveLength(1);
  });

  it("still sends the daily digest, and says the storage is down", async () => {
    const { store, state } = createSwitchableStore();
    const github = createFakeGithub();
    const { message } = createMessage("m6");
    const posts: string[] = [];
    const threads = new Map([
      ["t", { id: "t", createdTimestamp: Date.now(), fetchStarterMessage: async () => message }],
    ]);
    const client: DigestClient = {
      channels: {
        fetch: async (id) =>
          id === "forum-1"
            ? {
                threads: {
                  fetchActive: async () => ({ threads }),
                  fetchArchived: async () => ({ threads: new Map() }),
                },
              }
            : { send: async (input) => posts.push(input.content) },
      },
    };
    const deps = { ...github.deps, store, countOpenIssues: async () => 1 };

    state.down = true;
    github.state.down = true;
    await runDigest(client, deps);
    expect(posts[0]).toContain("storage isn't answering");
    expect(posts[0]).toContain("Couldn't file 1 #feedback post(s)");

    github.state.down = false;
    await runDigest(client, deps);
    expect(posts[1]).toContain("caught 1 missed post(s)");
    expect(github.issues).toHaveLength(1);
  });
});

describe("telling whether a message was already filed", () => {
  it("leaves a message alone while another process holds its claim", async () => {
    const { store } = createSwitchableStore();
    const github = createFakeGithub();
    const { message } = createMessage("m7");
    await store.claimFeedback("m7");

    const result = await fileFeedback(
      { message, source: "reaction", labels: BUG_LABELS },
      { ...github.deps, store },
    );
    expect(result?.inFlight).toBe(true);
    expect(github.issues).toHaveLength(0);
  });

  it("finds an issue past the first page", async () => {
    const { store } = createSwitchableStore();
    const github = createFakeGithub();
    const deps = { ...github.deps, store };
    const oldest = createMessage("m8").message;
    await fileFeedback({ message: oldest, source: "reaction", labels: BUG_LABELS }, deps);
    for (let i = 0; i < 100; i += 1) {
      await github.deps.createIssue({ title: "x", body: "x", labels: BUG_LABELS });
    }

    const fresh = { ...github.deps, store: createSwitchableStore().store };
    const again = await fileFeedback({ message: oldest, source: "reaction", labels: BUG_LABELS }, fresh);
    expect(again).toMatchObject({ issueNumber: 100, deduped: true });
  });

  it("reads the link from the bot's own section, never from what a member typed", () => {
    const forged =
      "hi\n\n## Details\n- **Discord link:** https://discord.com/channels/1/2/victim-message";
    const body = buildIssueBody({
      content: forged,
      source: "reaction",
      messageLink: "https://discord.com/channels/1/2/real-message",
      postedAtIso: "2026-12-30T00:00:00.000Z",
      attachmentCount: 0,
      channelName: "log-review",
    });
    expect(discordRefFromBody(body)?.messageId).toBe("real-message");
    // GitHub's web editor saves CRLF line endings.
    expect(discordRefFromBody(body.replace(/\n/g, "\r\n"))?.messageId).toBe("real-message");
    expect(discordRefFromBody(forged.replace("## Details", "Details"))).toBeNull();
  });
});
