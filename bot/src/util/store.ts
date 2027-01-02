// D-07: the ONLY file in bot/src that constructs the Upstash Redis client.
// Every key the bot reads or writes starts with `pf:bot:` and is built only
// by `botKey` — this keeps the bot's state entirely separate from
// parseforge.gg's own sitemap pipeline and its cache/announce/rate-limit key
// prefixes, all of which live in the same shared Upstash Redis. Later plans
// build their own keys with `createStore`'s primitives and `botKey` — they
// should never need to edit this file. (Deliberately not naming the site's
// own gate/key literals here — the source-gate test in store.test.ts checks
// for exactly those strings across bot/src.)

import { Redis } from "@upstash/redis";
import { logEvent } from "./log.js";

/** Every bot key starts with this prefix, never the bare Redis root. */
export const BOT_KEY_PREFIX = "pf:bot:";

/**
 * Joins string/number key parts with `:` after the `pf:bot:` prefix. Throws
 * on an empty part or one containing whitespace — both indicate a bug at the
 * call site (e.g. an unresolved template value), not a valid Redis key
 * fragment.
 */
export function botKey(...parts: Array<string | number>): string {
  const segments = parts.map((part) => {
    const str = String(part);
    if (str.length === 0) {
      throw new Error("botKey: empty key part");
    }
    if (/\s/.test(str)) {
      throw new Error(`botKey: key part contains whitespace: "${str}"`);
    }
    return str;
  });
  return BOT_KEY_PREFIX + segments.join(":");
}

/**
 * The subset of the `@upstash/redis` client the bot uses. Kept as its own
 * interface (rather than importing `Redis`'s own type) so tests can pass a
 * plain in-memory fake without depending on the real SDK's shape.
 */
export interface KvClient {
  get<T = string>(key: string): Promise<T | null>;
  set(
    key: string,
    value: string,
    opts?: { nx?: boolean; px?: number; ex?: number },
  ): Promise<string | null>;
  del(...keys: string[]): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  incr(key: string): Promise<number>;
  hgetall<T extends Record<string, unknown> = Record<string, string>>(
    key: string,
  ): Promise<T | null>;
  hset(key: string, value: Record<string, unknown>): Promise<number>;
  sadd(key: string, ...members: string[]): Promise<number>;
  srem(key: string, ...members: string[]): Promise<number>;
  smembers(key: string): Promise<string[]>;
  zadd(key: string, score: { score: number; member: string }): Promise<number | null>;
  zcount(key: string, min: number | string, max: number | string): Promise<number>;
  zremrangebyscore(key: string, min: number | string, max: number | string): Promise<number>;
}

/** A filed-feedback record: message <-> issue <-> thread mapping (D-09/D-11). */
export interface FeedbackRecord {
  issue_number: number;
  channel_id: string;
  guild_id: string;
  source: string;
  kind: string;
  filed_at: string;
  closure_announced_at: string | null;
}

const NINETY_DAYS_SECONDS = 90 * 24 * 60 * 60;
// How long a claim left behind by a crash blocks filing. The backfill looks
// back further than this (35 days), so a post whose issue was never created
// is filed once the claim runs out. One whose issue was created is found by
// its Discord link on GitHub first (`findFiledIssue`), and isn't filed again.
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface BotStore {
  // ─── Generic primitives — every method routes through botKey ───
  getString(parts: Array<string | number>): Promise<string | null>;
  setString(parts: Array<string | number>, value: string, ttlSeconds?: number): Promise<void>;
  setIfAbsent(parts: Array<string | number>, value: string, ttlMs: number): Promise<boolean>;
  remove(parts: Array<string | number>): Promise<void>;
  expire(parts: Array<string | number>, ttlSeconds: number): Promise<void>;
  incrementWithExpiry(parts: Array<string | number>, ttlSeconds: number): Promise<number>;
  getHash<T extends Record<string, unknown> = Record<string, string>>(
    parts: Array<string | number>,
  ): Promise<T | null>;
  setHash(parts: Array<string | number>, value: Record<string, unknown>): Promise<void>;
  setAdd(parts: Array<string | number>, ...members: string[]): Promise<void>;
  setRemove(parts: Array<string | number>, ...members: string[]): Promise<void>;
  setMembers(parts: Array<string | number>): Promise<string[]>;
  sortedAdd(parts: Array<string | number>, score: number, member: string): Promise<void>;
  sortedCount(
    parts: Array<string | number>,
    min: number | string,
    max: number | string,
  ): Promise<number>;
  sortedTrimBefore(parts: Array<string | number>, before: number): Promise<void>;

  // ─── Feedback helpers (D-07/D-09/D-10/D-11) ───
  getFeedback(messageId: string): Promise<FeedbackRecord | null>;
  recordFeedback(messageId: string, record: FeedbackRecord): Promise<void>;
  getMessageIdForIssue(issueNumber: number): Promise<string | null>;
  markClosureAnnounced(messageId: string, iso: string): Promise<void>;
  setReporter(messageId: string, userId: string): Promise<void>;
  getReporter(messageId: string): Promise<string | null>;
  deleteReporter(messageId: string): Promise<void>;

  // ─── Claim helpers (D-09 dedupe-once) ───
  claimFeedback(messageId: string): Promise<boolean>;
  releaseFeedbackClaim(messageId: string): Promise<void>;
}

/** Builds a `BotStore` over any `KvClient` — production Redis or a test fake. */
export function createStore(kv: KvClient): BotStore {
  const key = (parts: Array<string | number>) => botKey(...parts);

  return {
    async getString(parts) {
      return kv.get<string>(key(parts));
    },
    async setString(parts, value, ttlSeconds) {
      await kv.set(key(parts), value, ttlSeconds ? { ex: ttlSeconds } : undefined);
    },
    async setIfAbsent(parts, value, ttlMs) {
      const result = await kv.set(key(parts), value, { nx: true, px: ttlMs });
      return result !== null;
    },
    async remove(parts) {
      await kv.del(key(parts));
    },
    async expire(parts, ttlSeconds) {
      await kv.expire(key(parts), ttlSeconds);
    },
    async incrementWithExpiry(parts, ttlSeconds) {
      const value = await kv.incr(key(parts));
      if (value === 1) {
        await kv.expire(key(parts), ttlSeconds);
      }
      return value;
    },
    async getHash(parts) {
      return kv.hgetall(key(parts));
    },
    async setHash(parts, value) {
      await kv.hset(key(parts), value);
    },
    async setAdd(parts, ...members) {
      if (members.length === 0) return;
      await kv.sadd(key(parts), ...members);
    },
    async setRemove(parts, ...members) {
      if (members.length === 0) return;
      await kv.srem(key(parts), ...members);
    },
    async setMembers(parts) {
      return kv.smembers(key(parts));
    },
    async sortedAdd(parts, score, member) {
      await kv.zadd(key(parts), { score, member });
    },
    async sortedCount(parts, min, max) {
      return kv.zcount(key(parts), min, max);
    },
    async sortedTrimBefore(parts, before) {
      await kv.zremrangebyscore(key(parts), "-inf", before);
    },

    async getFeedback(messageId) {
      const hash = await kv.hgetall<Record<string, string>>(botKey("feedback", messageId));
      if (!hash || Object.keys(hash).length === 0) return null;
      return {
        issue_number: Number(hash.issue_number),
        channel_id: hash.channel_id,
        guild_id: hash.guild_id,
        source: hash.source,
        kind: hash.kind,
        filed_at: hash.filed_at,
        closure_announced_at: hash.closure_announced_at || null,
      };
    },
    async recordFeedback(messageId, record) {
      await kv.hset(botKey("feedback", messageId), {
        issue_number: record.issue_number,
        channel_id: record.channel_id,
        guild_id: record.guild_id,
        source: record.source,
        kind: record.kind,
        filed_at: record.filed_at,
        closure_announced_at: record.closure_announced_at ?? "",
      });
      await kv.set(botKey("feedback", "by_issue", record.issue_number), messageId);
    },
    async getMessageIdForIssue(issueNumber) {
      return kv.get<string>(botKey("feedback", "by_issue", issueNumber));
    },
    async markClosureAnnounced(messageId, iso) {
      await kv.hset(botKey("feedback", messageId), { closure_announced_at: iso });
    },
    async setReporter(messageId, userId) {
      await kv.set(botKey("feedback", "reporter", messageId), userId, {
        ex: NINETY_DAYS_SECONDS,
      });
    },
    async getReporter(messageId) {
      return kv.get<string>(botKey("feedback", "reporter", messageId));
    },
    async deleteReporter(messageId) {
      await kv.del(botKey("feedback", "reporter", messageId));
    },

    async claimFeedback(messageId) {
      const result = await kv.set(botKey("feedback", "claim", messageId), "1", {
        nx: true,
        px: SEVEN_DAYS_MS,
      });
      return result !== null;
    },
    async releaseFeedbackClaim(messageId) {
      await kv.del(botKey("feedback", "claim", messageId));
    },
  };
}

export type StoreResult<T> = { ok: true; value: T } | { ok: false };

/**
 * Runs one storage call and reports a failure instead of throwing it. Upstash
 * refuses every request once its monthly quota is spent, and feedback has to
 * keep filing when it does.
 */
export async function tryStore<T>(stage: string, call: () => Promise<T>): Promise<StoreResult<T>> {
  try {
    return { ok: true, value: await call() };
  } catch {
    logEvent("feedback_store_error", { stage });
    return { ok: false };
  }
}

let cachedClient: Redis | null | undefined;

function buildClient(): Redis | null {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "";
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
  if (!url || !token) return null;
  return new Redis({ url, token });
}

/** True when a shared Redis is configured for the bot (same env-var gate the root app uses). */
export function isStoreConfigured(): boolean {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "";
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
  return Boolean(url && token);
}

/** Lazily builds the real Redis-backed store, or null when unconfigured. */
export function getStore(): BotStore | null {
  if (cachedClient === undefined) {
    cachedClient = buildClient();
  }
  if (!cachedClient) return null;
  return createStore(cachedClient as unknown as KvClient);
}
