// /help's Redis-backed knowledge base (D-07/D-15). All state lives under
// `pf:bot:help:*` via `BotStore`'s generic primitives — no new `store.ts`
// method, no new Redis client. Article hashes live at `help:article:{id}`;
// `help:published`/`help:pending` are the only sets `/help` itself ever
// reads from (a draft or an archived article is never searchable).

import { createHash } from "node:crypto";
import { HELP_SEED_ARTICLES } from "./generated/help-seed.js";
import { logEvent } from "./util/log.js";
import { getStore, type BotStore } from "./util/store.js";

export type HelpArticleStatus = "published" | "pending_review" | "archived";
export type HelpArticleSource = "seed" | "auto";

export interface HelpArticleRecord {
  id: string;
  title: string;
  description: string;
  content: string;
  status: HelpArticleStatus;
  slug: string;
  source: HelpArticleSource;
  source_url: string;
  content_hash: string;
  created_at: string;
  updated_at: string;
  /** Set only on an `auto` draft (D-15) — the sanitised question that prompted it, no asker id. */
  origin_question?: string;
}

export interface HelpSeedArticle {
  slug: string;
  title: string;
  description: string;
  content: string;
  sourceUrl: string;
}

export interface HelpKbDeps {
  store?: BotStore | null;
  /** Testability override for `seedHelpArticles` — defaults to the real generated seed. */
  seeds?: readonly HelpSeedArticle[];
}

const PUBLISHED_SET_LIMIT = 60;

function resolveStore(deps: HelpKbDeps): BotStore | null {
  return deps.store !== undefined ? deps.store : getStore();
}

function toRecord(id: string, hash: Record<string, string>): HelpArticleRecord | null {
  if (!hash || Object.keys(hash).length === 0) return null;
  const status = hash.status as HelpArticleStatus;
  if (status !== "published" && status !== "pending_review" && status !== "archived") return null;
  return {
    id,
    title: hash.title ?? "",
    description: hash.description ?? "",
    content: hash.content ?? "",
    status,
    slug: hash.slug ?? "",
    source: (hash.source as HelpArticleSource) ?? "auto",
    source_url: hash.source_url ?? "",
    content_hash: hash.content_hash ?? "",
    created_at: hash.created_at ?? "",
    updated_at: hash.updated_at ?? "",
    origin_question: hash.origin_question || undefined,
  };
}

/** Reads one article by id, or null when missing/malformed. */
export async function getArticle(id: string, deps: HelpKbDeps = {}): Promise<HelpArticleRecord | null> {
  const store = resolveStore(deps);
  if (!store) return null;
  const hash = await store.getHash<Record<string, string>>(["help", "article", id]);
  if (!hash) return null;
  return toRecord(id, hash);
}

/**
 * Reads the published set (at most 60 ids) and returns every article whose
 * status is `published` — a defensive re-check, so a race with `archiveArticle`
 * or `publishArticle` can never surface a non-published article. Soft-fails
 * to `[]` when the store is unconfigured.
 */
export async function listPublishedArticles(deps: HelpKbDeps = {}): Promise<HelpArticleRecord[]> {
  const store = resolveStore(deps);
  if (!store) return [];

  const ids = (await store.setMembers(["help", "published"])).slice(0, PUBLISHED_SET_LIMIT);
  const records: HelpArticleRecord[] = [];
  for (const id of ids) {
    const hash = await store.getHash<Record<string, string>>(["help", "article", id]);
    if (!hash) continue;
    const record = toRecord(id, hash);
    if (record && record.status === "published") records.push(record);
  }
  return records;
}

function contentHash(title: string, content: string): string {
  return createHash("sha256").update(`${title}\n${content}`).digest("hex");
}

export interface SeedHelpArticlesResult {
  upserted: number;
  archived: number;
}

/**
 * Upserts every seed article (id `seed-{slug}`) as `published`, skipping any
 * whose content hash hasn't changed since the last run, and archives any
 * previously-seeded id no longer present in the seed list — idempotent, run
 * on every bot start (`index.ts`). Drafts (`auto`-sourced, `pending_review`)
 * are never touched; this only ever writes `seed-*` ids.
 */
export async function seedHelpArticles(deps: HelpKbDeps = {}): Promise<SeedHelpArticlesResult> {
  const store = resolveStore(deps);
  if (!store) return { upserted: 0, archived: 0 };

  const seeds = deps.seeds ?? HELP_SEED_ARTICLES;
  const existingPublished = await store.setMembers(["help", "published"]);
  const seedIds = new Set(seeds.map((seed) => `seed-${seed.slug}`));
  const now = new Date().toISOString();

  let upserted = 0;
  for (const seed of seeds) {
    const id = `seed-${seed.slug}`;
    const hash = contentHash(seed.title, seed.content);
    const existing = await store.getHash<Record<string, string>>(["help", "article", id]);
    if (existing && existing.content_hash === hash) {
      // Unchanged — still make sure it's in the published set (defensive: a
      // prior run could have crashed between the hash write and the set add).
      if (!existingPublished.includes(id)) await store.setAdd(["help", "published"], id);
      continue;
    }
    await store.setHash(["help", "article", id], {
      title: seed.title,
      description: seed.description,
      content: seed.content,
      status: "published",
      slug: seed.slug,
      source: "seed",
      source_url: seed.sourceUrl,
      content_hash: hash,
      created_at: existing?.created_at || now,
      updated_at: now,
    });
    await store.setAdd(["help", "published"], id);
    upserted += 1;
  }

  let archived = 0;
  for (const id of existingPublished) {
    if (id.startsWith("seed-") && !seedIds.has(id)) {
      await store.setHash(["help", "article", id], { status: "archived", updated_at: now });
      await store.setRemove(["help", "published"], id);
      archived += 1;
    }
  }

  logEvent("help_seeded", { upserted, archived });
  return { upserted, archived };
}
