// What the bot may say in public, whatever the model or a member writes:
// /help never gives gameplay advice, never posts an answer of unknown
// confidence or an off-site link (D-14, T-05.1-37/41), and member text renders
// inertly in a public GitHub issue (D-10, T-05.1-02).

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));

import { buildIssueBody } from "./feedback.js";
import {
  REDIRECT,
  answerQuestion,
  decideHelpReply,
  findDisallowedLink,
  handleHelp,
  isGameplayAdviceQuestion,
  parseStructured,
  type HelpInteraction,
} from "./help.js";
import { getArticle, listPublishedArticles, seedHelpArticles } from "./help-kb.js";
import { logEvent } from "./util/log.js";
import { sanitizeForPublic } from "./util/sanitize.js";
import { createStore, type BotStore, type KvClient } from "./util/store.js";

const ZWSP = "​";

/**
 * Hash/set-only fake. Like the real Upstash client, it JSON-parses hash values
 * on read, so a stored "1" comes back as the number 1.
 */
class FakeKv {
  private hashes = new Map<string, Record<string, string>>();
  private sets = new Map<string, Set<string>>();

  async hgetall(key: string): Promise<Record<string, unknown> | null> {
    const hash = this.hashes.get(key);
    if (!hash) return null;
    return Object.fromEntries(
      Object.entries(hash).map(([k, v]) => {
        try {
          return [k, JSON.parse(v)];
        } catch {
          return [k, v];
        }
      }),
    );
  }
  async hset(key: string, value: Record<string, unknown>): Promise<number> {
    const hash = this.hashes.get(key) ?? {};
    for (const [k, v] of Object.entries(value)) hash[k] = String(v);
    this.hashes.set(key, hash);
    return Object.keys(value).length;
  }
  async sadd(key: string, ...members: string[]): Promise<number> {
    const set = this.sets.get(key) ?? new Set<string>();
    for (const m of members) set.add(m);
    this.sets.set(key, set);
    return members.length;
  }
  async srem(key: string, ...members: string[]): Promise<number> {
    for (const m of members) this.sets.get(key)?.delete(m);
    return members.length;
  }
  async smembers(key: string): Promise<string[]> {
    return [...(this.sets.get(key) ?? [])];
  }
}

function makeStore(): BotStore {
  return createStore(new FakeKv() as unknown as KvClient);
}

const seed = (slug: string, title = slug, content = `${slug} content`) => ({
  slug,
  title,
  description: "",
  content,
  sourceUrl: "",
});

const reply = (coverage: string, answer = "The Healer tab shows HPS.", ...rest: string[]) =>
  [`COVERAGE: ${coverage}`, "===ANSWER===", answer, ...rest].join("\n");

const noIssues = async () => [];

beforeEach(() => {
  vi.mocked(logEvent).mockClear();
});

describe("gameplay-advice pre-filter", () => {
  it.each([
    "Why is my parse low?",
    "why is my dps so bad on gruul",
    "How do I improve my DPS?",
    "how can I get better healing as a resto shaman",
    "what's the best rotation for fury warrior",
    "What gear should a Fury warrior use?",
    "which flask should I use as a mage",
    "best talent build for holy paladin",
    "what consumables should I bring to Karazhan",
    "What does the Healer tab show and how do I improve my HPS?",
    "What does a grey parse mean? How do I improve my DPS?",
  ])("redirects without searching or calling Claude: %s", async (question) => {
    const askClaude = vi.fn(async () => reply("covered"));
    const searchIssues = vi.fn(noIssues);
    const decision = await answerQuestion(question, { store: makeStore(), askClaude, searchIssues });

    expect(decision).toEqual({ kind: "redirect", via: "rule" });
    expect(askClaude).not.toHaveBeenCalled();
    expect(searchIssues).not.toHaveBeenCalled();
  });

  it.each([
    "What does the Healer tab show?",
    "What does the TBC raid audit check?",
    "Does the audit check talents?",
    "Is it free?",
    "Why does ParseForge show lower DPS than Warcraft Logs?",
    "How do I paste a report link?",
    "Is the buff uptime bug fixed?",
    "What does a green parse mean?",
    "What do the grey and blue DPS colors mean?",
    "What does the rotation section show?",
  ])("lets a product question through: %s", async (question) => {
    expect(isGameplayAdviceQuestion(question)).toBe(false);
    const askClaude = vi.fn(async () => reply("covered"));
    const decision = await answerQuestion(question, {
      store: makeStore(),
      askClaude,
      searchIssues: noIssues,
    });
    expect(decision.kind).toBe("answer");
    expect(askClaude).toHaveBeenCalledTimes(1);
  });

  it("does not join words from separate sentences", () => {
    expect(isGameplayAdviceQuestion("Where is the DPS tab? My internet is bad.")).toBe(false);
  });

  it("shows the fixed copy and logs that a rule decided it", async () => {
    const editReply = vi.fn<(opts: { embeds: Array<{ data: { description?: string } }> }) => Promise<void>>(async () => {});
    const interaction = {
      options: { getString: () => "Why is my parse low?" },
      deferReply: vi.fn(async () => undefined),
      editReply,
    } as unknown as HelpInteraction;

    await handleHelp(interaction, { store: makeStore(), askClaude: async () => "unused" });

    expect(editReply.mock.calls[0][0].embeds[0].data.description).toBe(REDIRECT);
    expect(logEvent).toHaveBeenCalledWith("help_answered", { coverage: "redirect", via: "rule" });
  });
});

describe("redirect-only guides", () => {
  const ADVICE = ["guide-improve-dps-wow-classic", "guide-raid-preparation-checklist"];

  it("are tagged at seed time, survive Upstash's value parsing, and never reach the prompt", async () => {
    const store = makeStore();
    const seeds = [
      ...ADVICE.map((slug) => seed(slug, `ADVICE ${slug}`, "healer tab report raid question words")),
      seed("healer-tab", "The Healer tab", "PRODUCT healer tab"),
    ];
    await seedHelpArticles({ store, seeds });

    for (const slug of ADVICE) {
      expect((await getArticle(`seed-${slug}`, { store }))?.redirect_only).toBe(true);
    }
    expect((await getArticle("seed-healer-tab", { store }))?.redirect_only).toBe(false);

    const askClaude = vi.fn<(input: { prompt: string }) => Promise<string>>(async () => reply("covered"));
    await answerQuestion("What raid report words does the healer tab show?", {
      store,
      askClaude,
      searchIssues: noIssues,
    });
    const { prompt } = askClaude.mock.calls[0][0];
    expect(prompt).toContain("PRODUCT healer tab");
    expect(prompt).not.toContain("ADVICE");
  });

  it("re-seeds only the advice guides when the tag is first introduced, then nothing", async () => {
    const store = makeStore();
    const seeds = [...ADVICE.map((s) => seed(s)), seed("a"), seed("b")];
    await seedHelpArticles({ store, seeds });
    // An article stored before the tag existed.
    for (const { slug } of seeds) {
      await store.setHash(["help", "article", `seed-${slug}`], { redirect_only: "" });
    }
    // Excluded even before re-seeding runs.
    expect((await getArticle(`seed-${ADVICE[0]}`, { store }))?.redirect_only).toBe(true);

    expect(await seedHelpArticles({ store, seeds })).toEqual({ upserted: 2, archived: 0 });
    expect(await seedHelpArticles({ store, seeds })).toEqual({ upserted: 0, archived: 0 });
  });
});

describe("published article retrieval", () => {
  it("returns all 75 of 75 published articles", async () => {
    const store = makeStore();
    const seeds = Array.from({ length: 75 }, (_, i) => seed(`s${i}`));
    await seedHelpArticles({ store, seeds });
    expect(await listPublishedArticles({ store })).toHaveLength(75);
  });

  it("republishes a seed that was archived and then re-added unchanged", async () => {
    const store = makeStore();
    await seedHelpArticles({ store, seeds: [seed("a"), seed("b")] });
    await seedHelpArticles({ store, seeds: [seed("b")] });
    expect((await getArticle("seed-a", { store }))?.status).toBe("archived");

    await seedHelpArticles({ store, seeds: [seed("a"), seed("b")] });
    expect((await listPublishedArticles({ store })).map((a) => a.id)).toEqual(["seed-a", "seed-b"]);
  });
});

describe("exact COVERAGE gate", () => {
  it.each(["covered-ish", "partial", "maybe", "partially covered"])("hands off on %s", (coverage) => {
    expect(decideHelpReply(parseStructured(reply(coverage)))).toEqual({
      kind: "handoff",
      reason: "unknown_coverage",
    });
  });

  it.each([
    ["**covered**", "covered"],
    ['"novel".', "novel"],
  ])("accepts %s", (coverage, expected) => {
    expect(decideHelpReply(parseStructured(reply(coverage)))).toMatchObject({
      kind: "answer",
      coverage: expected,
    });
  });
});

describe("answer link allow-list", () => {
  it.each([
    "no links at all",
    "https://parseforge.gg/guides.",
    "www.parseforge.gg",
    "https://classic.warcraftlogs.com/reports/ABC123#fight=5",
    "https://warcraftlogs.com",
    "<https://github.com/alexandermayes/parseforge/issues/3>",
    "[the issue](https://github.com/alexandermayes/parseforge/issues/3)",
    "https://discord.com/channels/1552413469301678122/1/2",
  ])("allows %s", (text) => {
    expect(findDisallowedLink(text)).toBeNull();
  });

  it.each([
    "https://evil.example",
    "https://parseforge.gg.evil.example",
    "https://parseforge.gg@evil.example/",
    "https://user@parseforge.gg/",
    "https://github.com/someone-else/repo",
    "https://github.com/alexandermayes/parseforge-fake",
    "www.evil.example",
    "[parseforge.gg](https://evil.example)",
    "discord.gg/abc",
    "https://discord.com/invite/abc",
    "https://discord.com/channels/999/1/2",
    "https://parseforge.gg then https://evil.example",
  ])("flags %s", (text) => {
    expect(findDisallowedLink(text)).not.toBeNull();
  });

  it("turns a flagged answer into a handoff: #ops is told and no draft is queued", async () => {
    vi.stubEnv("OPS_CHANNEL_ID", "ops-1");
    const store = makeStore();
    const send = vi.fn<(msg: { content?: string }) => Promise<unknown>>(async () => ({ id: "m1", react: async () => undefined }));
    const editReply = vi.fn<(opts: unknown) => Promise<void>>(async () => {});
    const interaction = {
      options: { getString: () => "How do I paste a report link?" },
      guildId: "g",
      channelId: "c",
      deferReply: async () => undefined,
      editReply,
      fetchReply: async () => ({ id: "r" }),
      client: { channels: { fetch: async () => ({ send }) } },
    } as unknown as HelpInteraction;

    await handleHelp(interaction, {
      store,
      searchIssues: noIssues,
      askClaude: async () =>
        reply(
          "novel",
          "See https://evil.example",
          "===ARTICLE_TITLE===",
          "T",
          "===ARTICLE_CONTENT===",
          "C",
        ),
    });
    vi.unstubAllEnvs();

    expect(JSON.stringify(editReply.mock.calls)).not.toContain("evil.example");
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].content).toContain("How do I paste a report link?");
    expect(await store.setMembers(["help", "pending"])).toEqual([]);
    expect(logEvent).toHaveBeenCalledWith("help_deferred", { reason: "disallowed_link" });
  });
});

describe("member text in a public issue is inert", () => {
  it("removes markdown and HTML images", () => {
    expect(sanitizeForPublic("a ![x](https://t.example/p.png) b")).toBe("a (image removed) b");
    expect(sanitizeForPublic("a <IMG src=x> b")).toBe("a (image removed) b");
  });

  it("neutralises issue references", () => {
    expect(sanitizeForPublic("same as #7")).toBe(`same as #${ZWSP}7`);
    expect(sanitizeForPublic("other/repo#3")).toBe(`other/repo#${ZWSP}3`);
    expect(sanitizeForPublic("see GH-9")).toBe(`see GH${ZWSP}-9`);
  });

  it("escapes headings so a forged Details section cannot exist", () => {
    expect(sanitizeForPublic("hi\n## Details\nfake")).toBe("hi\n\\## Details\nfake");
    const body = buildIssueBody({
      content: "real report\n## Details\n- **Reporter:** someone else",
      source: "forum",
      messageLink: "https://discord.com/channels/1/2/3",
      postedAtIso: "2026-12-16T00:00:00.000Z",
      attachmentCount: 0,
    });
    expect(body.split("\n## Details")).toHaveLength(2);
  });

  it("gives the same result when applied twice", () => {
    const input = "     ## Top\n@everyone ![a](b) <img src=x> #7 a/b#3 GH-9\n### More";
    const once = sanitizeForPublic(input);
    expect(sanitizeForPublic(once)).toBe(once);
  });
});
