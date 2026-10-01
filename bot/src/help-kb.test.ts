// Task 2 (05.1-07): the generated /help seed (one article per guide
// directory, per tbc-audit FAQ item, and the Discord server copy) and
// `seedHelpArticles`'s idempotent upsert/archive into Redis. Never hits
// real Upstash — every store is an in-memory fake.

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));

import { logEvent } from "./util/log.js";
import { HELP_SEED_ARTICLES } from "./generated/help-seed.js";
import {
  getArticle,
  listPublishedArticles,
  seedHelpArticles,
  type HelpSeedArticle,
} from "./help-kb.js";
import { createStore, type KvClient } from "./util/store.js";

beforeEach(() => {
  vi.mocked(logEvent).mockClear();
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
