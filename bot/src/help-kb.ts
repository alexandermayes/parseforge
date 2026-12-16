// /help's Redis-backed knowledge base (D-07/D-15). All state lives under
// `pf:bot:help:*` via `BotStore`'s generic primitives — no new `store.ts`
// method, no new Redis client. Article hashes live at `help:article:{id}`;
// `help:published`/`help:pending` are the only sets `/help` itself ever
// reads from (a draft or an archived article is never searchable).

import { createHash, randomUUID } from "node:crypto";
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
  /** Gameplay-advice guide: stored for the record, never given to Claude as /help context (D-14). */
  redirect_only?: boolean;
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

/**
 * Seeded guides that are gameplay advice, not product help (D-14). They are
 * tagged `redirect_only` at seed time and never become /help context.
 */
export const REDIRECT_ONLY_SEED_SLUGS: ReadonlySet<string> = new Set([
  "guide-improve-dps-wow-classic",
  "guide-raid-preparation-checklist",
]);

/**
 * The real Upstash client JSON-parses hash values on read, so a stored "1"
 * comes back as the number 1. Compare as a string or the tag is silently lost.
 */
function isRedirectOnlyFlag(value: unknown): boolean {
  return String(value ?? "") === "1";
}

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
    // The slug check covers an article stored before the tag existed.
    redirect_only:
      isRedirectOnlyFlag(hash.redirect_only) || REDIRECT_ONLY_SEED_SLUGS.has(hash.slug ?? ""),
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
 * Reads the whole published set (ids sorted, so ranking ties are
 * deterministic) and returns every article whose status is `published` — a defensive re-check, so a race with `archiveArticle`
 * or `publishArticle` can never surface a non-published article. Soft-fails
 * to `[]` when the store is unconfigured.
 */
export async function listPublishedArticles(deps: HelpKbDeps = {}): Promise<HelpArticleRecord[]> {
  const store = resolveStore(deps);
  if (!store) return [];

  const ids = (await store.setMembers(["help", "published"])).map(String).sort();
  const records = await Promise.all(ids.map((id) => getArticle(id, { store })));
  return records.filter((r): r is HelpArticleRecord => r?.status === "published");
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
 * that is already published with the same content and redirect-only tag, and archives any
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
    const redirectOnly = REDIRECT_ONLY_SEED_SLUGS.has(seed.slug);
    const existing = await store.getHash<Record<string, string>>(["help", "article", id]);
    if (
      existing &&
      existing.content_hash === hash &&
      existing.status === "published" &&
      isRedirectOnlyFlag(existing.redirect_only) === redirectOnly
    ) {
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
      redirect_only: redirectOnly ? "1" : "",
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

// ─── Draft growth — queue, review, publish/archive (D-15) ──────────────

function slugify(text: string): string {
  const s = (text || "article")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return s || "article";
}

export interface HelpDraftInput {
  title: string;
  description: string;
  content: string;
}

/**
 * Stores a novel-coverage answer as a `pending_review` article (id
 * `draft-{uuid}`), carrying the sanitised origin question (the caller
 * sanitises and caps it — D-10) but never an asker id. Returns the new id.
 */
export async function queueDraftArticle(
  sanitizedQuestion: string,
  draft: HelpDraftInput,
  deps: HelpKbDeps = {},
): Promise<string> {
  const store = resolveStore(deps);
  const id = `draft-${randomUUID()}`;
  if (!store) return id;

  const now = new Date().toISOString();
  await store.setHash(["help", "article", id], {
    title: draft.title,
    description: draft.description,
    content: draft.content,
    status: "pending_review",
    slug: "",
    source: "auto",
    source_url: "",
    content_hash: contentHash(draft.title, draft.content),
    created_at: now,
    updated_at: now,
    origin_question: sanitizedQuestion,
  });
  await store.setAdd(["help", "pending"], id);
  return id;
}

/** Maps an `#ops` review message id to the draft article it reviews. */
export async function setReviewMessage(
  articleId: string,
  _channelId: string,
  messageId: string,
  deps: HelpKbDeps = {},
): Promise<void> {
  const store = resolveStore(deps);
  if (!store) return;
  await store.setString(["help", "review", messageId], articleId);
}

/** Reads back the draft article id a review message maps to, or null. */
export async function articleIdForReviewMessage(
  messageId: string,
  deps: HelpKbDeps = {},
): Promise<string | null> {
  const store = resolveStore(deps);
  if (!store) return null;
  return store.getString(["help", "review", messageId]);
}

/**
 * Publishes a `pending_review` article: assigns its slug
 * (`slugify(title)-{idPrefix}`, LootList+ parity), moves it from the
 * pending set to the published set. No-op (`false`) when the article is
 * missing or not pending.
 */
export async function publishArticle(id: string, deps: HelpKbDeps = {}): Promise<boolean> {
  const store = resolveStore(deps);
  if (!store) return false;

  const hash = await store.getHash<Record<string, string>>(["help", "article", id]);
  if (!hash || hash.status !== "pending_review") return false;

  const idPrefix = id.replace(/^(draft|seed)-/, "").slice(0, 8);
  const slug = `${slugify(hash.title ?? "")}-${idPrefix}`;
  await store.setHash(["help", "article", id], {
    status: "published",
    slug,
    updated_at: new Date().toISOString(),
  });
  await store.setRemove(["help", "pending"], id);
  await store.setAdd(["help", "published"], id);
  return true;
}

/** Archives a `pending_review` article (discard). No-op when not pending. */
export async function archiveArticle(id: string, deps: HelpKbDeps = {}): Promise<boolean> {
  const store = resolveStore(deps);
  if (!store) return false;

  const hash = await store.getHash<Record<string, string>>(["help", "article", id]);
  if (!hash || hash.status !== "pending_review") return false;

  await store.setHash(["help", "article", id], {
    status: "archived",
    updated_at: new Date().toISOString(),
  });
  await store.setRemove(["help", "pending"], id);
  return true;
}
