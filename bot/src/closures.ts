// Closure sweep (D-11): polls GitHub for recently-closed `discord-source`
// issues and, for each one this bot filed, posts a reply in the original
// thread and retitles it — exactly once. Ported from LootList+'s
// discord-bot/closures.js — see 05.1-PATTERNS.md.

import { isFeedbackConfigured } from "./feedback.js";
import { listRecentIssues as ghListRecentIssues, type RecentIssue } from "./util/github.js";
import { logEvent } from "./util/log.js";
import { getStore, type BotStore } from "./util/store.js";

const LOOKBACK_HOURS = 24;
const SWEEP_INTERVAL_MS = 10 * 60 * 1000;
const INITIAL_DELAY_MS = 30_000;
const THREAD_NAME_MAX_CHARS = 100;

// Matches any "(WORD) " prefix already applied by a previous sweep, so a
// rename is safe to run on every sweep without double-tagging.
const ALREADY_MARKED_RE = /^\([A-Z][A-Z ]*\)\s/;

function isFeatureRequest(issue: RecentIssue): boolean {
  return issue.labels.includes("enhancement");
}

/** The title prefix for a closed issue's thread (D-11). */
export function resolveTitlePrefix(issue: RecentIssue): string {
  const notPlanned = issue.state_reason === "not_planned";
  if (isFeatureRequest(issue)) {
    return notPlanned ? "(NOT PLANNED) " : "(SHIPPED) ";
  }
  return notPlanned ? "(CLOSED) " : "(FIXED) ";
}

/** Applies `prefix` to `name` unless it is already tagged; caps at Discord's 100-char limit. */
export function applyTitlePrefix(name: string, prefix: string): string {
  if (ALREADY_MARKED_RE.test(name)) return name;
  return (prefix + name).slice(0, THREAD_NAME_MAX_CHARS);
}

/** The one-line closure announcement posted in the thread. */
export function buildCloseMessage(issue: RecentIssue): string {
  if (issue.state_reason === "not_planned") {
    return `Zev closed #${issue.number} without a change (not planned): ${issue.html_url}`;
  }
  if (isFeatureRequest(issue)) {
    return `✅ Shipped — Zev closed #${issue.number} as shipped: ${issue.html_url}`;
  }
  return `✅ Fixed — Zev closed #${issue.number} as fixed: ${issue.html_url}`;
}

// ─── Discord client subset ──────────────────────────────────────────────
// Structural, not `import type { Client }` — lets tests pass a plain fake.

export interface ClosureChannel {
  isThread?(): boolean;
  name?: string;
  send(input: {
    content: string;
    allowedMentions?: { parse: string[] };
  }): Promise<unknown>;
  setName(name: string): Promise<unknown>;
}

export interface ClosureClient {
  channels: { fetch(id: string): Promise<ClosureChannel | null> };
}

export interface ClosureDeps {
  store?: BotStore | null;
  listRecentIssues?: typeof ghListRecentIssues;
}

async function processClosedIssue(
  client: ClosureClient,
  store: BotStore,
  issue: RecentIssue,
): Promise<void> {
  const messageId = await store.getMessageIdForIssue(issue.number);
  if (!messageId) return; // not filed by this bot

  const record = await store.getFeedback(messageId);
  if (!record) return;

  const alreadyAnnounced = Boolean(record.closure_announced_at);

  const channel = await client.channels.fetch(record.channel_id).catch(() => null);
  if (!channel) {
    logEvent("closure_sweep_error", { stage: "channel_fetch", issue: issue.number });
    return;
  }

  if (!alreadyAnnounced) {
    try {
      await channel.send({ content: buildCloseMessage(issue), allowedMentions: { parse: [] } });
    } catch {
      logEvent("closure_sweep_error", { stage: "send", issue: issue.number });
      return;
    }
  }

  if (channel.isThread?.()) {
    const prefix = resolveTitlePrefix(issue);
    const currentName = channel.name ?? "";
    const newName = applyTitlePrefix(currentName, prefix);
    if (newName !== currentName) {
      try {
        await channel.setName(newName);
      } catch {
        // Discord's undocumented thread-rename rate limit, or a permission
        // gap — non-fatal, the closure message already posted.
        logEvent("thread_rename_failed", { issue: issue.number });
      }
    }
  }

  if (!alreadyAnnounced) {
    await store.markClosureAnnounced(messageId, new Date().toISOString());
    logEvent("closure_announced", {
      kind: record.kind,
      reason: issue.state_reason ?? "completed",
    });
  }
}

/** Runs one closure sweep: lists closed issues, announces any this bot filed. */
export async function runClosureSweep(
  client: ClosureClient,
  deps: ClosureDeps = {},
): Promise<void> {
  const store = deps.store ?? getStore();
  if (!store) return;
  const listIssues = deps.listRecentIssues ?? ghListRecentIssues;

  const sinceIso = new Date(Date.now() - LOOKBACK_HOURS * 60 * 60 * 1000).toISOString();

  let closed: RecentIssue[];
  try {
    closed = await listIssues("closed", sinceIso);
  } catch {
    logEvent("closure_sweep_error", { stage: "list_issues" });
    return;
  }

  for (const issue of closed) {
    try {
      await processClosedIssue(client, store, issue);
    } catch {
      logEvent("closure_sweep_error", { stage: "process_issue", issue: issue.number });
    }
  }
}

/** Schedules the closure sweep: once after 30s, then every 10 minutes. */
export function scheduleClosureSweep(client: ClosureClient, deps: ClosureDeps = {}): void {
  if (!isFeedbackConfigured()) return;

  setTimeout(() => {
    runClosureSweep(client, deps).catch(() => {
      logEvent("closure_sweep_error", { stage: "initial" });
    });
  }, INITIAL_DELAY_MS);

  setInterval(() => {
    runClosureSweep(client, deps).catch(() => {
      logEvent("closure_sweep_error", { stage: "interval" });
    });
  }, SWEEP_INTERVAL_MS);
}
