// Task 1 tracer (05.1-07): `/help` answers a product question from
// published articles, redirects gameplay questions, and hands off to Zev
// when unsure or when Claude is unavailable — never a guess (D-14). Every
// dependency (store, Claude, GitHub) is a fake; this file never hits real
// Discord, Anthropic, GitHub or Upstash.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AskClaudeInput } from "./util/anthropic.js";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));
vi.mock("./util/anthropic.js", () => ({
  askClaude: vi.fn<(input: AskClaudeInput) => Promise<string | null>>(),
}));
vi.mock("./util/github.js", () => ({ searchIssues: vi.fn(async () => []) }));

import { logEvent } from "./util/log.js";
import { askClaude } from "./util/anthropic.js";
import { handleChatInput } from "./commands/dispatch.js";
import {
  ANSWER_MAX_CHARS,
  NO_ANSWER,
  REDIRECT,
  decideHelpReply,
  handleHelp,
  parseStructured,
  rankArticles,
  type HelpInteraction,
  type HelpOpsChannel,
} from "./help.js";
import { createStore, type KvClient } from "./util/store.js";
import type { HelpArticleRecord } from "./help-kb.js";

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

// ─── Minimal in-memory KvClient fake with working set primitives (the
// published/pending sets help-kb.ts relies on) — duplicated per this
// phase's established convention (see feedback.test.ts) of keeping shared
// fakes inside test files rather than src/. ─────────────────────────────

class FakeKv implements KvClient {
  private strings = new Map<string, { value: string; expiresAt?: number }>();
  private hashes = new Map<string, Record<string, string>>();
  private sets = new Map<string, Set<string>>();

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
      if (this.sets.delete(k)) count += 1;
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
    this.expireIfNeeded(key);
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

async function seedPublishedArticle(
  kv: FakeKv,
  id: string,
  fields: Partial<HelpArticleRecord>,
): Promise<void> {
  const now = new Date().toISOString();
  const hash: Record<string, string> = {
    title: fields.title ?? "Untitled",
    description: fields.description ?? "",
    content: fields.content ?? "",
    status: "published",
    slug: fields.slug ?? id,
    source: fields.source ?? "seed",
    source_url: fields.source_url ?? "",
    content_hash: fields.content_hash ?? "hash",
    created_at: now,
    updated_at: now,
  };
  await kv.hset(`pf:bot:help:article:${id}`, hash);
  await kv.sadd("pf:bot:help:published", id);
}

function fakeOpsChannel(): {
  channel: HelpOpsChannel;
  sent: Array<{ content?: string; allowedMentions?: { parse: string[] } }>;
} {
  const sent: Array<{ content?: string; allowedMentions?: { parse: string[] } }> = [];
  let nextId = 1;
  const channel: HelpOpsChannel = {
    async send(input) {
      sent.push(input);
      return { id: `ops-msg-${nextId++}`, react: vi.fn(async () => undefined) };
    },
  };
  return { channel, sent };
}

interface FakeReplyEmbed {
  data: { title?: string; description?: string };
}

function createFakeHelpInteraction(opts: {
  question: string;
  opsChannel?: HelpOpsChannel | null;
}): HelpInteraction & { deferReply: ReturnType<typeof vi.fn>; editReply: ReturnType<typeof vi.fn> } {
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
  return interaction as unknown as HelpInteraction & {
    deferReply: ReturnType<typeof vi.fn>;
    editReply: ReturnType<typeof vi.fn>;
  };
}

function firstEmbed(replyArg: unknown): FakeReplyEmbed {
  const embeds = (replyArg as { embeds: FakeReplyEmbed[] }).embeds;
  return embeds[0];
}

// ─── Tracer: the full /help command through the dispatch layer ─────────

describe("handleHelp — tracer: answers a product question from published articles (Task 1)", () => {
  it("passes the guard, defers publicly, prompts Claude with both articles, and edits the reply to one embed", async () => {
    const kv = new FakeKv();
    const store = createStore(kv);
    await seedPublishedArticle(kv, "a1", {
      title: "The Healer tab",
      content: "Open the Healer tab to see HPS percentiles and healing breakdown.",
    });
    await seedPublishedArticle(kv, "a2", {
      title: "Reading the gear audit",
      content: "The gear audit flags missing enchants and empty gem sockets.",
    });

    mockAskClaude.mockResolvedValueOnce(
      ["COVERAGE: covered", "===ANSWER===", "Open the Healer tab…"].join("\n"),
    );

    const interaction = {
      commandName: "help",
      user: { id: "123456789012345678" },
      options: { getString: () => "What does the Healer tab show?" },
      guildId: "guild-1",
      channelId: "channel-1",
      replied: false,
      deferred: false,
      deferReply: vi.fn<(opts?: { ephemeral?: boolean }) => Promise<void>>().mockResolvedValue(undefined),
      editReply: vi.fn<(opts?: unknown) => Promise<void>>().mockResolvedValue(undefined),
      reply: vi.fn<(opts?: unknown) => Promise<void>>().mockResolvedValue(undefined),
      fetchReply: vi.fn(async () => ({ id: "reply-message-1" })),
      client: { channels: { fetch: async () => null } },
    };

    await handleChatInput(interaction as never, {
      store,
      now: () => new Date("2026-10-01T12:00:00.000Z"),
    });

    expect(interaction.deferReply).toHaveBeenCalledWith();
    expect(mockAskClaude).toHaveBeenCalledTimes(1);
    const call = mockAskClaude.mock.calls[0][0];
    expect(call.system).toContain("ParseForge");
    expect(call.prompt).toContain("Healer tab");
    expect(call.prompt).toContain("gear audit");
    expect(call.prompt).toContain("What does the Healer tab show?");
    expect(call.effort).toBe("medium");
    expect(call.maxTokens).toBe(8000);

    expect(interaction.editReply).toHaveBeenCalledTimes(1);
    const embed = firstEmbed(interaction.editReply.mock.calls[0][0]);
    expect(embed.data.description).toBe("Open the Healer tab…");

    expect(logEvent).toHaveBeenCalledWith("help_answered", { coverage: "covered" });
    expect(logEvent).not.toHaveBeenCalledWith("limit_hit", expect.anything());

    // The guard's own daily-cap increment left the "help" bucket at 1 for
    // today — confirms /help passed through checkCommandAllowed, not around it.
    const dayCount = await store.getString(["cap", "help", "2026-10-01"]);
    expect(dayCount).toBe("1");
  });
});

// ─── Handoff / redirect / askClaude-null (direct handleHelp calls) ─────

describe("handleHelp — handoff and redirect (Task 1)", () => {
  it("COVERAGE: none / NO_ANSWER hands off and posts the sanitised question + reply link to #ops", async () => {
    process.env.OPS_CHANNEL_ID = "ops-channel-1";
    mockAskClaude.mockResolvedValueOnce(["COVERAGE: none", "===ANSWER===", NO_ANSWER].join("\n"));

    const { channel, sent } = fakeOpsChannel();
    const interaction = createFakeHelpInteraction({
      question: "Does ParseForge read Naxxramas logs?",
      opsChannel: channel,
    });

    await handleHelp(interaction, { store: makeStore() });

    const embed = firstEmbed(interaction.editReply.mock.calls[0][0]);
    expect(embed.data.description).toContain("passed this to Zev");
    expect(embed.data.description).not.toContain(NO_ANSWER);

    expect(sent).toHaveLength(1);
    expect(sent[0].content).toContain("Does ParseForge read Naxxramas logs?");
    expect(sent[0].content).toContain(
      "https://discord.com/channels/guild-1/channel-1/reply-message-1",
    );
    expect(sent[0].allowedMentions).toEqual({ parse: [] });
  });

  it("COVERAGE: redirect shows the fixed redirect copy whatever ANSWER says", async () => {
    mockAskClaude.mockResolvedValueOnce(
      ["COVERAGE: redirect", "===ANSWER===", "Use more haste."].join("\n"),
    );
    const interaction = createFakeHelpInteraction({
      question: "Is 1200 DPS good for a hunter in Karazhan?",
    });

    await handleHelp(interaction, { store: makeStore() });

    const embed = firstEmbed(interaction.editReply.mock.calls[0][0]);
    expect(embed.data.description).toBe(REDIRECT);
    expect(embed.data.description).toContain("/analyze");
    expect(embed.data.description).toContain("#log-review");
    expect(logEvent).toHaveBeenCalledWith("help_answered", {
      coverage: "redirect",
      via: "model",
    });
  });

  it("askClaude returning null (unset key, refusal, error) produces the handoff and logs nothing identifying", async () => {
    mockAskClaude.mockResolvedValueOnce(null);
    const interaction = createFakeHelpInteraction({ question: "secret question text goes here" });

    await handleHelp(interaction, { store: makeStore() });

    const embed = firstEmbed(interaction.editReply.mock.calls[0][0]);
    expect(embed.data.description).toContain("passed this to Zev");

    const loggedCalls = vi.mocked(logEvent).mock.calls as unknown as Array<
      [string, Record<string, unknown>?]
    >;
    for (const [, props] of loggedCalls) {
      expect(JSON.stringify(props ?? {})).not.toContain("secret question text");
    }
  });
});

// ─── parseStructured — LootList+ parity (ported unchanged) ─────────────

describe("parseStructured", () => {
  it('parses a "covered" reply and leaves the article draft empty', () => {
    const raw = [
      "COVERAGE: covered",
      "===ANSWER===",
      "Open the Healer tab to see HPS percentiles.",
      "===ARTICLE_TITLE===",
      "",
      "===ARTICLE_DESCRIPTION===",
      "",
      "===ARTICLE_CONTENT===",
      "",
    ].join("\n");

    const out = parseStructured(raw);
    expect(out.coverage).toBe("covered");
    expect(out.answer).toBe("Open the Healer tab to see HPS percentiles.");
    expect(out.title).toBe("");
    expect(out.content).toBe("");
  });

  it('parses a "novel" reply and extracts the multi-line article draft', () => {
    const raw = [
      "COVERAGE: novel",
      "===ANSWER===",
      "Yes — the raid overview shows every player's throughput at once.",
      "===ARTICLE_TITLE===",
      "Reading the raid overview",
      "===ARTICLE_DESCRIPTION===",
      "How the raid overview summarizes the whole raid",
      "===ARTICLE_CONTENT===",
      "# Raid overview",
      "",
      "Shows throughput, deaths and consumables for everyone.",
    ].join("\n");

    const out = parseStructured(raw);
    expect(out.coverage).toBe("novel");
    expect(out.answer).toBe(
      "Yes — the raid overview shows every player's throughput at once.",
    );
    expect(out.title).toBe("Reading the raid overview");
    expect(out.description).toBe("How the raid overview summarizes the whole raid");
    expect(out.content).toBe(
      "# Raid overview\n\nShows throughput, deaths and consumables for everyone.",
    );
  });

  it("surfaces NO_ANSWER so the caller can hand off to a human", () => {
    const raw = ["COVERAGE: none", "===ANSWER===", "NO_ANSWER"].join("\n");
    const out = parseStructured(raw);
    expect(out.coverage).toBe("none");
    expect(out.answer).toBe("NO_ANSWER");
  });

  it('defaults coverage to "none" when the marker is missing', () => {
    const out = parseStructured("just some text with no markers");
    expect(out.coverage).toBe("none");
  });
});

describe("decideHelpReply", () => {
  it("cuts an answer longer than 3800 characters to 3800 with an ellipsis", () => {
    const longAnswer = "a".repeat(4000);
    const parsed = parseStructured(`COVERAGE: covered\n===ANSWER===\n${longAnswer}`);
    const decision = decideHelpReply(parsed);
    expect(decision.kind).toBe("answer");
    if (decision.kind === "answer") {
      expect(decision.text.length).toBe(ANSWER_MAX_CHARS);
      expect(decision.text.endsWith("…")).toBe(true);
    }
  });
});

describe("rankArticles", () => {
  it("keeps the top 8 articles ranked by shared question words", () => {
    const articles: HelpArticleRecord[] = Array.from({ length: 10 }, (_, i) => ({
      id: `a${i}`,
      title: i === 0 ? "The Healer tab" : `Article ${i}`,
      description: "",
      content: i === 0 ? "healer tab percentiles" : "unrelated filler content",
      status: "published",
      slug: `a${i}`,
      source: "seed",
      source_url: "",
      content_hash: "h",
      created_at: "",
      updated_at: "",
    }));
    const ranked = rankArticles("What does the Healer tab show?", articles);
    expect(ranked.length).toBeLessThanOrEqual(8);
    expect(ranked[0].id).toBe("a0");
  });
});
