// Daily #ops digest and the duplicate-proof forum backfill (D-01, D-09).
// The backfill calls `fileFeedback` — the single filing entry point — for
// every forum starter it scans; it never creates a GitHub issue itself.
// Ported from LootList+'s discord-bot/digest.js — see 05.1-PATTERNS.md.

import {
  fileFeedback as filingFn,
  forumLabelsFor,
  isFeedbackConfigured,
  type FeedbackMessage,
  type FileFeedbackDeps,
  type FileFeedbackResult,
} from "./feedback.js";
import { countOpenIssues as ghCountOpenIssues } from "./util/github.js";
import { logEvent } from "./util/log.js";
import { getStore, tryStore, type BotStore } from "./util/store.js";

// Upstash's quota is monthly, so storage can stay down for most of a month
// (15 to 30 December 2026). The window has to outlast that, or posts from the
// start of an outage are never filed: two from 28 December weren't.
const BACKFILL_DAYS = 35;
const DIGEST_LOOKBACK_MS = 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const BOOT_BACKFILL_DELAY_MS = 60_000;
const TARGET_HOUR_PT = 9;

// ─── Discord client subset (structural, not `import type { Client }`) ──

export interface DigestThread {
  id: string;
  createdTimestamp: number;
  fetchStarterMessage(): Promise<FeedbackMessage | null>;
}

export interface DigestForumChannel {
  threads: {
    fetchActive(): Promise<{ threads: Map<string, DigestThread> }>;
    fetchArchived(opts: { limit: number }): Promise<{ threads: Map<string, DigestThread> }>;
  };
}

export interface DigestOpsChannel {
  send(input: {
    content: string;
    allowedMentions?: { parse: string[] };
  }): Promise<unknown>;
}

export interface DigestClient {
  channels: { fetch(id: string): Promise<(DigestForumChannel | DigestOpsChannel) | null> };
}

export interface DigestDeps extends FileFeedbackDeps {
  store?: BotStore | null;
  fileFeedback?: (
    input: { message: FeedbackMessage; source: string; labels: string[] },
    deps?: FileFeedbackDeps,
  ) => Promise<FileFeedbackResult | null>;
  countOpenIssues?: (label: string) => Promise<number | null>;
}

export interface BackfillResult {
  scanned: number;
  filed: number;
  /** Posts that should have been filed and weren't. */
  failed: number;
}

/**
 * Walks `#feedback`'s active threads plus the latest 100 archived ones
 * created in the last 35 days, fetches each starter, skips bot authors,
 * and calls `fileFeedback` — the only filing call — with source `backfill`
 * and the tag-derived labels. Dedupe (claim-once) already lives in
 * `fileFeedback`, so a repeated backfill sweep can never double-file.
 */
export async function runBackfill(
  client: DigestClient,
  deps: DigestDeps = {},
): Promise<BackfillResult> {
  const channelId = process.env.FEEDBACK_CHANNEL_ID;
  if (!channelId) return { scanned: 0, filed: 0, failed: 0 };

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || !("threads" in channel)) {
    return { scanned: 0, filed: 0, failed: 0 };
  }

  const cutoff = Date.now() - BACKFILL_DAYS * DAY_MS;
  const fileFeedback = deps.fileFeedback ?? filingFn;

  let scanned = 0;
  let filed = 0;
  let failed = 0;

  try {
    const active = await channel.threads.fetchActive().catch(() => ({ threads: new Map() }));
    const archived = await channel.threads
      .fetchArchived({ limit: 100 })
      .catch(() => ({ threads: new Map() }));
    const threads = [...active.threads.values(), ...archived.threads.values()];

    for (const thread of threads) {
      if (thread.createdTimestamp < cutoff) continue;
      const starter = await thread.fetchStarterMessage().catch(() => null);
      if (!starter || starter.author?.bot) continue;
      scanned += 1;
      const result = await fileFeedback(
        { message: starter, source: "backfill", labels: forumLabelsFor(starter) },
        deps,
      );
      if (!result) failed += 1;
      else if (!result.deduped) filed += 1;
    }
  } catch {
    failed += 1;
    logEvent("backfill_run", { scanned, filed, failed, error: true });
    return { scanned, filed, failed };
  }

  logEvent("backfill_run", { scanned, filed, failed });
  return { scanned, filed, failed };
}

export interface DigestMessageInput {
  forum: number;
  reaction: number;
  backfill: number;
  openCount: number | null;
  backfillResult: BackfillResult;
  /** The store refused the counts, so the numbers above mean nothing. */
  storeDown?: boolean;
}

/** Renders the daily #ops digest — counts only, never a Discord id. */
export function buildDigestMessage(input: DigestMessageInput): string {
  const total = input.forum + input.reaction + input.backfill;
  const lines = [
    "📋 ParseForge feedback digest — last 24h",
    input.storeDown
      ? "⚠️ The bot's storage isn't answering, so there are no counts today. New reports still file. Check the Upstash quota."
      : `Filed: ${total} (${input.forum} from the forum, ${input.reaction} from Zev's reactions, ${input.backfill} from backfill)`,
    input.openCount !== null ? `Open total: ${input.openCount}` : "Open total: unavailable",
    input.backfillResult.filed > 0
      ? `Backfill: caught ${input.backfillResult.filed} missed post(s) out of ${input.backfillResult.scanned} scanned`
      : `Backfill: scanned ${input.backfillResult.scanned}, ${input.backfillResult.failed > 0 ? "filed none" : "nothing missed"}`,
  ];
  if (input.backfillResult.failed > 0) {
    lines.push(
      `⚠️ Couldn't file ${input.backfillResult.failed} #feedback post(s). The bot tries again each day for 35 days after a post goes up.`,
    );
  }
  return lines.join("\n");
}

async function countFiledSince(
  store: BotStore,
  source: string,
  sinceMs: number,
  nowMs: number,
): Promise<number> {
  return store.sortedCount(["feedback", "filed", source], sinceMs, nowMs);
}

/** Runs the backfill, tallies the last 24h of filings by source, and posts the digest to #ops. */
export async function runDigest(client: DigestClient, deps: DigestDeps = {}): Promise<void> {
  if (!isFeedbackConfigured()) {
    logEvent("digest_run", { ok: false, reason: "not_configured" });
    return;
  }
  const store = deps.store ?? getStore();
  if (!store) {
    logEvent("digest_run", { ok: false, reason: "not_configured" });
    return;
  }

  const backfillResult = await runBackfill(client, deps);

  const now = Date.now();
  const since = now - DIGEST_LOOKBACK_MS;
  const counts = await tryStore("digest_counts", () =>
    Promise.all([
      countFiledSince(store, "forum", since, now),
      countFiledSince(store, "reaction", since, now),
      countFiledSince(store, "backfill", since, now),
    ]),
  );
  const [forumCount, reactionCount, backfillCount] = counts.ok ? counts.value : [0, 0, 0];

  const countOpen = deps.countOpenIssues ?? ghCountOpenIssues;
  let openCount: number | null;
  try {
    openCount = await countOpen("discord-source");
  } catch {
    openCount = null;
  }

  const message = buildDigestMessage({
    forum: forumCount,
    reaction: reactionCount,
    backfill: backfillCount,
    openCount,
    backfillResult,
    storeDown: !counts.ok,
  });

  const opsChannelId = process.env.OPS_CHANNEL_ID;
  if (!opsChannelId) {
    logEvent("config_missing", { capability: "ops" });
  } else {
    const opsChannel = await client.channels.fetch(opsChannelId).catch(() => null);
    if (!opsChannel || !("send" in opsChannel)) {
      logEvent("digest_run", { ok: false, reason: "ops_channel_missing" });
    } else {
      try {
        await opsChannel.send({ content: message, allowedMentions: { parse: [] } });
      } catch {
        logEvent("digest_run", { ok: false, reason: "send_failed" });
      }
    }
  }

  await tryStore("digest_last_run", () =>
    store.setString(["digest", "last_run"], new Date(now).toISOString()),
  );
  logEvent("digest_run", {
    ok: true,
    forum: forumCount,
    reaction: reactionCount,
    backfill: backfillCount,
    scanned: backfillResult.scanned,
    filed: backfillResult.filed,
    failed: backfillResult.failed,
  });
}

/** Ms until the next 09:00 America/Los_Angeles, computed via Intl so DST transitions are handled for free. */
export function msUntilNext9amPT(now: Date = new Date()): number {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const nowSecPT =
    parseInt(parts.hour ?? "0", 10) * 3600 +
    parseInt(parts.minute ?? "0", 10) * 60 +
    parseInt(parts.second ?? "0", 10);
  const targetSec = TARGET_HOUR_PT * 3600;
  const daySec = 24 * 3600;
  const deltaSec = ((targetSec - nowSecPT + daySec) % daySec) || daySec;
  return deltaSec * 1000;
}

/** Soft-gates on feedback + #ops being configured, then chains 24-hour runs from the next 09:00 PT. */
export function scheduleDigest(client: DigestClient): void {
  if (!isFeedbackConfigured()) return;
  if (!process.env.OPS_CHANNEL_ID) return;

  const tick = () => {
    runDigest(client).catch(() => {
      logEvent("digest_run", { ok: false, reason: "unhandled" });
    });
    setTimeout(tick, DAY_MS);
  };
  setTimeout(tick, msUntilNext9amPT(new Date()));
}

/** Runs the forum backfill once, 60 seconds after the bot comes ready. */
export function scheduleBootBackfill(client: DigestClient): void {
  setTimeout(() => {
    runBackfill(client).catch(() => {
      logEvent("backfill_run", { scanned: 0, filed: 0, failed: 0, error: true });
    });
  }, BOOT_BACKFILL_DELAY_MS);
}
