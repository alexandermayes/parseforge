// Task 2 (05.1-07): the generated /help seed (one article per guide
// directory, per tbc-audit FAQ item, and the Discord server copy) and
// `seedHelpArticles`'s idempotent upsert/archive into Redis. Never hits
// real Upstash — every store is an in-memory fake.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AskClaudeInput } from "./util/anthropic.js";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));
vi.mock("./util/anthropic.js", () => ({
  askClaude: vi.fn<(input: AskClaudeInput) => Promise<string | null>>(),
}));
vi.mock("./util/github.js", () => ({ searchIssues: vi.fn(async () => []) }));

import { logEvent } from "./util/log.js";
import { askClaude } from "./util/anthropic.js";
import { HELP_SEED_ARTICLES } from "./generated/help-seed.js";
import {
  archiveArticle,
  articleIdForReviewMessage,
  getArticle,
  listPublishedArticles,
  publishArticle,
  queueDraftArticle,
  seedHelpArticles,
  setReviewMessage,
  type HelpSeedArticle,
} from "./help-kb.js";
import { handleHelp, type HelpInteraction, type HelpOpsChannel, type HelpOpsMessage } from "./help.js";
import { handleHelpReviewReaction, type HelpReviewReactionLike, type HelpReviewUserLike } from "./help-review.js";
import { DEVELOPER_ROLE_ID } from "./util/constants.js";
import { createStore, type KvClient } from "./util/store.js";

const mockAskClaude = vi.mocked(askClaude);

const ENV_KEYS = ["OPS_CHANNEL_ID"] as const;
const savedEnv: Partial<Record<string, string>> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  vi.mocked(logEvent).mockClear();
  mockAskClaude.mockReset();
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

// ─── Minimal in-memory KvClient fake with working set primitives —
// duplicated per this phase's established convention (see feedback.test.ts)
// of keeping shared fakes inside test files rather than src/. ────────────

class FakeKv implements KvClient {
  private strings = new Map<string, { value: string; expiresAt?: number }>();
  private hashes = new Map<string, Record<string, string>>();
  private sets = new Map<string, Set<string>>();

  async get<T = string>(key: string): Promise<T | null> {
    const entry = this.strings.get(key);
    return entry ? (entry.value as unknown as T) : null;
  }
  async set(key: string, value: string): Promise<string | null> {
    this.strings.set(key, { value });
    return "OK";
  }
  async del(...keys: string[]): Promise<number> {
    let count = 0;
    for (const k of keys) {
      if (this.strings.delete(k)) count += 1;
      if (this.hashes.delete(k)) count += 1;
      if (this.sets.delete(k)) count += 1;
    }
    return count;
  }
  async expire(): Promise<number> {
    return 0;
  }
  async incr(key: string): Promise<number> {
    const entry = this.strings.get(key);
    const next = (entry ? Number(entry.value) : 0) + 1;
    this.strings.set(key, { value: String(next) });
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
  async sadd(key: string, ...members: string[]): Promise<number> {
    const set = this.sets.get(key) ?? new Set<string>();
    let added = 0;
    for (const m of members) {
      if (!set.has(m)) {
        set.add(m);
        added += 1;
      }
    }
    this.sets.set(key, set);
    return added;
  }
  async srem(key: string, ...members: string[]): Promise<number> {
    const set = this.sets.get(key);
    if (!set) return 0;
    let removed = 0;
    for (const m of members) if (set.delete(m)) removed += 1;
    return removed;
  }
  async smembers(key: string): Promise<string[]> {
    return [...(this.sets.get(key) ?? [])];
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

function makeStore() {
  return createStore(new FakeKv());
}

const FIXTURE_SEEDS: HelpSeedArticle[] = [
  {
    slug: "alpha",
    title: "Alpha article",
    description: "The first fixture article",
    content: "A".repeat(220),
    sourceUrl: "https://parseforge.gg/guides/alpha",
  },
  {
    slug: "beta",
    title: "Beta article",
    description: "The second fixture article",
    content: "B".repeat(220),
    sourceUrl: "https://parseforge.gg/guides/beta",
  },
];

// ─── HELP_SEED_ARTICLES — the generated seed itself ────────────────────

describe("HELP_SEED_ARTICLES (generated from the site's own content)", () => {
  it("holds one article per guide directory, one per tbc-audit FAQ item, and the Discord server article", () => {
    const slugs = HELP_SEED_ARTICLES.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length); // unique

    const guideSlugs = slugs.filter((s) => s.startsWith("guide-"));
    const faqSlugs = slugs.filter((s) => s.startsWith("faq-tbc-audit-"));
    expect(guideSlugs.length).toBe(5);
    expect(faqSlugs.length).toBe(6);
    expect(slugs).toContain("discord-server");
  });

  it("every article has a title and content between 200 and 8000 characters, with no className=, JSX tag, or leftover brace", () => {
    for (const article of HELP_SEED_ARTICLES) {
      expect(article.title.length).toBeGreaterThan(0);
      expect(article.content.length).toBeGreaterThanOrEqual(200);
      expect(article.content.length).toBeLessThanOrEqual(8000);
      expect(article.content).not.toContain("className=");
      expect(article.content).not.toMatch(/<\/?(?:h2|h3|li|p|div|span|Link|a|code|strong|em|ul|table)[ >]/i);
      expect(article.content).not.toMatch(/\{[^{}]*\}/);
    }
  });

  it("gives every guide and the FAQ a source URL; discord-server has none", () => {
    for (const article of HELP_SEED_ARTICLES) {
      if (article.slug === "discord-server") {
        expect(article.sourceUrl).toBe("");
      } else {
        expect(article.sourceUrl).toMatch(/^https:\/\/parseforge\.gg\//);
      }
    }
  });
});

// ─── seedHelpArticles — idempotent upsert + archive ────────────────────

describe("seedHelpArticles", () => {
  it("writes every seed as published and adds it to the published set; a second run upserts nothing", async () => {
    const store = makeStore();

    const first = await seedHelpArticles({ store, seeds: FIXTURE_SEEDS });
    expect(first).toEqual({ upserted: 2, archived: 0 });

    const alpha = await getArticle("seed-alpha", { store });
    expect(alpha?.status).toBe("published");
    expect(alpha?.source).toBe("seed");
    expect(alpha?.title).toBe("Alpha article");

    const published = await listPublishedArticles({ store });
    expect(published.map((a) => a.id).sort()).toEqual(["seed-alpha", "seed-beta"]);

    const second = await seedHelpArticles({ store, seeds: FIXTURE_SEEDS });
    expect(second).toEqual({ upserted: 0, archived: 0 });

    expect(logEvent).toHaveBeenCalledWith("help_seeded", { upserted: 2, archived: 0 });
    expect(logEvent).toHaveBeenCalledWith("help_seeded", { upserted: 0, archived: 0 });
  });

  it("updates a seed whose content changed", async () => {
    const store = makeStore();
    await seedHelpArticles({ store, seeds: FIXTURE_SEEDS });

    const changed = [
      { ...FIXTURE_SEEDS[0], content: "A".repeat(300) },
      FIXTURE_SEEDS[1],
    ];
    const result = await seedHelpArticles({ store, seeds: changed });
    expect(result).toEqual({ upserted: 1, archived: 0 });

    const alpha = await getArticle("seed-alpha", { store });
    expect(alpha?.content.length).toBe(300);
  });

  it("archives a seed no longer in the list and removes it from the published set; drafts are untouched", async () => {
    const store = makeStore();
    await seedHelpArticles({ store, seeds: FIXTURE_SEEDS });

    // A pending draft (not seed-sourced) must survive a seeding run untouched.
    await store.setHash(["help", "article", "draft-1"], {
      title: "A member's question",
      description: "",
      content: "Draft content",
      status: "pending_review",
      slug: "",
      source: "auto",
      source_url: "",
      content_hash: "x",
      created_at: "now",
      updated_at: "now",
    });
    await store.setAdd(["help", "pending"], "draft-1");

    const onlyBeta = [FIXTURE_SEEDS[1]];
    const result = await seedHelpArticles({ store, seeds: onlyBeta });
    expect(result).toEqual({ upserted: 0, archived: 1 });

    const alpha = await getArticle("seed-alpha", { store });
    expect(alpha?.status).toBe("archived");

    const published = await listPublishedArticles({ store });
    expect(published.map((a) => a.id)).toEqual(["seed-beta"]);

    const draft = await getArticle("draft-1", { store });
    expect(draft?.status).toBe("pending_review");
    const pendingSet = await store.setMembers(["help", "pending"]);
    expect(pendingSet).toContain("draft-1");
  });
});

// ─── listPublishedArticles — never surfaces pending/archived ───────────

describe("listPublishedArticles", () => {
  it("never returns a pending or archived article", async () => {
    const store = makeStore();
    await store.setHash(["help", "article", "pending-1"], {
      title: "Pending",
      description: "",
      content: "x".repeat(200),
      status: "pending_review",
      slug: "",
      source: "auto",
      source_url: "",
      content_hash: "x",
      created_at: "now",
      updated_at: "now",
    });
    // Defensively added to the published set too — listPublishedArticles
    // must re-check status, not trust set membership alone.
    await store.setAdd(["help", "published"], "pending-1");

    const result = await listPublishedArticles({ store });
    expect(result).toEqual([]);
  });
});

// ─── Task 3: draft growth — queue, review, publish/archive (D-15) ──────

function fakeOpsChannel(): {
  channel: HelpOpsChannel;
  sent: Array<{ embeds?: unknown[]; content?: string }>;
  reactions: string[][];
} {
  const sent: Array<{ embeds?: unknown[]; content?: string }> = [];
  const reactions: string[][] = [];
  let nextId = 1;
  const channel: HelpOpsChannel = {
    async send(input) {
      sent.push(input);
      const msgReactions: string[] = [];
      reactions.push(msgReactions);
      const msg: HelpOpsMessage = {
        id: `ops-msg-${nextId++}`,
        async react(emoji: string) {
          msgReactions.push(emoji);
          return {};
        },
      };
      return msg;
    },
  };
  return { channel, sent, reactions };
}

function createFakeHelpInteraction(opts: {
  question: string;
  opsChannel?: HelpOpsChannel | null;
}): HelpInteraction & { editReply: ReturnType<typeof vi.fn> } {
  const interaction = {
    options: { getString: () => opts.question },
    guildId: "guild-1",
    channelId: "channel-1",
    deferReply: vi.fn<(opts?: { ephemeral?: boolean }) => Promise<void>>().mockResolvedValue(undefined),
    editReply: vi.fn<(opts?: unknown) => Promise<void>>().mockResolvedValue(undefined),
    fetchReply: vi.fn(async () => ({ id: "reply-message-1" })),
    client: {
      channels: {
        fetch: async (id: string) =>
          id === process.env.OPS_CHANNEL_ID ? (opts.opsChannel ?? null) : null,
      },
    },
  };
  return interaction as unknown as HelpInteraction & { editReply: ReturnType<typeof vi.fn> };
}

describe("queueDraftArticle", () => {
  it("stores a pending_review draft under the pending set, with the sanitised question but no asker id", async () => {
    const store = makeStore();
    const id = await queueDraftArticle(
      "What does the Healer tab show?",
      { title: "Reading the Healer tab", description: "", content: "x".repeat(250) },
      { store },
    );

    expect(id).toMatch(/^draft-/);
    const article = await getArticle(id, { store });
    expect(article?.status).toBe("pending_review");
    expect(article?.source).toBe("auto");
    expect(article?.origin_question).toBe("What does the Healer tab show?");

    const pendingSet = await store.setMembers(["help", "pending"]);
    expect(pendingSet).toContain(id);

    const published = await listPublishedArticles({ store });
    expect(published.map((a) => a.id)).not.toContain(id);
  });
});

describe("archiveArticle", () => {
  it("archives a pending draft directly and removes it from the pending set", async () => {
    const store = makeStore();
    const id = await queueDraftArticle(
      "A question nobody will approve",
      { title: "Untitled draft", description: "", content: "x".repeat(220) },
      { store },
    );

    const ok = await archiveArticle(id, { store });
    expect(ok).toBe(true);
    expect((await getArticle(id, { store }))?.status).toBe("archived");
    expect(await store.setMembers(["help", "pending"])).not.toContain(id);
  });

  it("returns false for an already-published article (no-op)", async () => {
    const store = makeStore();
    const id = await queueDraftArticle(
      "Another question",
      { title: "Another draft", description: "", content: "x".repeat(220) },
      { store },
    );
    await publishArticle(id, { store });

    const ok = await archiveArticle(id, { store });
    expect(ok).toBe(false);
    expect((await getArticle(id, { store }))?.status).toBe("published");
  });
});

describe("handleHelp — queues a novel answer's draft for #ops review (Task 3)", () => {
  it("posts one embed to OPS_CHANNEL_ID, adds both reactions, and maps the review message to the draft", async () => {
    process.env.OPS_CHANNEL_ID = "ops-channel-1";
    const store = makeStore();
    mockAskClaude.mockResolvedValueOnce(
      [
        "COVERAGE: novel",
        "===ANSWER===",
        "The Healer tab shows HPS percentiles for healers.",
        "===ARTICLE_TITLE===",
        "Reading the Healer tab",
        "===ARTICLE_DESCRIPTION===",
        "What the Healer tab shows",
        "===ARTICLE_CONTENT===",
        "# Healer tab\n\nShows HPS percentiles.",
      ].join("\n"),
    );

    const { channel, sent, reactions } = fakeOpsChannel();
    const interaction = createFakeHelpInteraction({
      question: "What does the Healer tab show?",
      opsChannel: channel,
    });

    await handleHelp(interaction, { store });

    expect(sent).toHaveLength(1);
    expect(reactions).toEqual([["✅", "🗑️"]]);
    expect(logEvent).toHaveBeenCalledWith("help_draft_queued", {});

    const articleId = await articleIdForReviewMessage("ops-msg-1", { store });
    expect(articleId).not.toBeNull();
    const article = await getArticle(articleId as string, { store });
    expect(article?.status).toBe("pending_review");
    expect(article?.title).toBe("Reading the Healer tab");

    // No asker id anywhere in the stored draft or the logged events.
    const loggedCalls = vi.mocked(logEvent).mock.calls as unknown as Array<
      [string, Record<string, unknown>?]
    >;
    for (const [, props] of loggedCalls) {
      expect(JSON.stringify(props ?? {})).not.toContain("guild-1");
    }
  });
});

function makeMember(hasDeveloperRole: boolean) {
  return {
    roles: { cache: { has: (roleId: string) => hasDeveloperRole && roleId === DEVELOPER_ROLE_ID } },
  };
}

async function setUpPendingReview(store: ReturnType<typeof makeStore>) {
  const articleId = await queueDraftArticle(
    "How do I read the gear audit?",
    { title: "Reading the gear audit", description: "", content: "x".repeat(250) },
    { store },
  );
  await setReviewMessage(articleId, "ops-channel-1", "review-msg-1", { store });
  return articleId;
}

function fakeReviewMessage(guildId: string | null, channelId: string) {
  const edits: Array<{ embeds: unknown[] }> = [];
  const message = {
    id: "review-msg-1",
    channelId,
    guild: guildId ? { id: guildId, members: { fetch: vi.fn() } } : null,
    embeds: [{ data: { title: "🆕 New help article — pending review", description: "x" } }],
    async edit(opts: { embeds: unknown[] }) {
      edits.push(opts);
      return {};
    },
  };
  return { message, edits };
}

describe("handleHelpReviewReaction (Task 3)", () => {
  it("a Developer-role ✅ publishes the draft, assigns a slug, and edits the footer", async () => {
    process.env.OPS_CHANNEL_ID = "ops-channel-1";
    const store = makeStore();
    const articleId = await setUpPendingReview(store);

    const { message, edits } = fakeReviewMessage("guild-1", "ops-channel-1");
    (message.guild!.members.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(makeMember(true));

    await handleHelpReviewReaction(
      { emoji: { name: "✅" }, message } as unknown as HelpReviewReactionLike,
      { id: "developer-1" } as HelpReviewUserLike,
      { store },
    );

    const article = await getArticle(articleId, { store });
    expect(article?.status).toBe("published");
    expect(article?.slug).toMatch(/^reading-the-gear-audit-/);
    expect(logEvent).toHaveBeenCalledWith("help_review", { decision: "published" });
    expect(edits).toHaveLength(1);
    const footer = (edits[0].embeds[0] as { data: { footer?: { text: string } } }).data.footer?.text;
    expect(footer).toBe("✅ Published by Zev — now searchable via /help.");

    const published = await listPublishedArticles({ store });
    expect(published.map((a) => a.id)).toContain(articleId);
  });

  it("a Developer-role 🗑️ archives the draft and edits the footer to the discard line", async () => {
    process.env.OPS_CHANNEL_ID = "ops-channel-1";
    const store = makeStore();
    const articleId = await setUpPendingReview(store);

    const { message, edits } = fakeReviewMessage("guild-1", "ops-channel-1");
    (message.guild!.members.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(makeMember(true));

    await handleHelpReviewReaction(
      { emoji: { name: "🗑️" }, message } as unknown as HelpReviewReactionLike,
      { id: "developer-1" } as HelpReviewUserLike,
      { store },
    );

    const article = await getArticle(articleId, { store });
    expect(article?.status).toBe("archived");
    expect(edits[0].embeds).toBeDefined();
    const footer = (edits[0].embeds[0] as { data: { footer?: { text: string } } }).data.footer?.text;
    expect(footer).toBe("🗑️ Discarded by Zev.");
  });

  it("a later reaction on an already-decided message does nothing", async () => {
    process.env.OPS_CHANNEL_ID = "ops-channel-1";
    const store = makeStore();
    const articleId = await setUpPendingReview(store);
    await publishArticle(articleId, { store });

    const { message, edits } = fakeReviewMessage("guild-1", "ops-channel-1");
    (message.guild!.members.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(makeMember(true));

    await handleHelpReviewReaction(
      { emoji: { name: "🗑️" }, message } as unknown as HelpReviewReactionLike,
      { id: "developer-1" } as HelpReviewUserLike,
      { store },
    );

    expect(edits).toHaveLength(0);
    const article = await getArticle(articleId, { store });
    expect(article?.status).toBe("published"); // unchanged
  });

  it("a reactor without the Developer role changes nothing", async () => {
    process.env.OPS_CHANNEL_ID = "ops-channel-1";
    const store = makeStore();
    const articleId = await setUpPendingReview(store);

    const { message, edits } = fakeReviewMessage("guild-1", "ops-channel-1");
    (message.guild!.members.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(makeMember(false));

    await handleHelpReviewReaction(
      { emoji: { name: "✅" }, message } as unknown as HelpReviewReactionLike,
      { id: "member-1" } as HelpReviewUserLike,
      { store },
    );

    expect(edits).toHaveLength(0);
    const article = await getArticle(articleId, { store });
    expect(article?.status).toBe("pending_review");
  });

  it("a bot reactor, another emoji, or a message outside OPS_CHANNEL_ID changes nothing", async () => {
    process.env.OPS_CHANNEL_ID = "ops-channel-1";
    const store = makeStore();
    const articleId = await setUpPendingReview(store);

    const { message: botMsg, edits: botEdits } = fakeReviewMessage("guild-1", "ops-channel-1");
    await handleHelpReviewReaction(
      { emoji: { name: "✅" }, message: botMsg } as unknown as HelpReviewReactionLike,
      { id: "developer-1", bot: true } as HelpReviewUserLike,
      { store },
    );
    expect(botEdits).toHaveLength(0);

    const { message: otherEmojiMsg, edits: otherEmojiEdits } = fakeReviewMessage("guild-1", "ops-channel-1");
    (otherEmojiMsg.guild!.members.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(makeMember(true));
    await handleHelpReviewReaction(
      { emoji: { name: "👍" }, message: otherEmojiMsg } as unknown as HelpReviewReactionLike,
      { id: "developer-1" } as HelpReviewUserLike,
      { store },
    );
    expect(otherEmojiEdits).toHaveLength(0);

    const { message: wrongChannelMsg, edits: wrongChannelEdits } = fakeReviewMessage(
      "guild-1",
      "some-other-channel",
    );
    await handleHelpReviewReaction(
      { emoji: { name: "✅" }, message: wrongChannelMsg } as unknown as HelpReviewReactionLike,
      { id: "developer-1" } as HelpReviewUserLike,
      { store },
    );
    expect(wrongChannelEdits).toHaveLength(0);

    const article = await getArticle(articleId, { store });
    expect(article?.status).toBe("pending_review");
  });

  it("a published draft is returned by listPublishedArticles; a pending one never is", async () => {
    const store = makeStore();
    const articleId = await setUpPendingReview(store);

    let published = await listPublishedArticles({ store });
    expect(published.map((a) => a.id)).not.toContain(articleId);

    await publishArticle(articleId, { store });
    published = await listPublishedArticles({ store });
    expect(published.map((a) => a.id)).toContain(articleId);
  });
});
