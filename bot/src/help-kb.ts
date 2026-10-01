// /help's Redis-backed knowledge base (D-07/D-15). All state lives under
// `pf:bot:help:*` via `BotStore`'s generic primitives — no new `store.ts`
// method, no new Redis client. Article hashes live at `help:article:{id}`;
// `help:published`/`help:pending` are the only sets `/help` itself ever
// reads from (a draft or an archived article is never searchable).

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

export interface HelpKbDeps {
  store?: BotStore | null;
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
