// Closure sweep (D-11/D-12): polls GitHub for recently-closed and
// recently-reopened `discord-source` issues and, for each one this bot
// filed, posts a reply in the original thread and retitles it — exactly
// once per transition. A bug closed as fixed also gets a private, one-time,
// non-pinging nudge in #ops (D-12) — granting the role and posting
// #changelog stay Zev's manual calls. Ported from LootList+'s
// discord-bot/closures.js — see 05.1-PATTERNS.md.

import { discordRefFromBody, isFeedbackConfigured, kindFromLabels } from "./feedback.js";
import { PARSEFORGE_GUILD_ID } from "./util/constants.js";
import {
  listIssueComments as ghListIssueComments,
  listRecentIssues as ghListRecentIssues,
  type IssueComment,
  type RecentIssue,
} from "./util/github.js";
import { logEvent } from "./util/log.js";
import { getStore, type BotStore, type FeedbackRecord } from "./util/store.js";
import { sanitizeForPublic } from "./util/sanitize.js";

const LOOKBACK_HOURS = 24;
const SWEEP_INTERVAL_MS = 10 * 60 * 1000;
const INITIAL_DELAY_MS = 30_000;
const THREAD_NAME_MAX_CHARS = 100;
const RESOLUTION_MAX_CHARS = 600;

// Only quote a comment from someone with standing on the repo — the repo is
// public, so anyone can comment, and we never want to quote a stranger's
// text into a member's private thread as if it were Zev's resolution.
const ELIGIBLE_RESOLUTION_ASSOCIATIONS = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

// Matches any "(WORD) " prefix already applied by a previous sweep, so a
// rename is safe to run on every sweep without double-tagging.
const ALREADY_MARKED_RE = /^\([A-Z][A-Z ]*\)\s/;

function isFeatureRequest(issue: RecentIssue): boolean {
  return issue.labels.includes("enhancement");
}

/** True when a bug closed with this state_reason counts as "fixed" (D-12 nudge condition). */
function isFixedBug(issue: RecentIssue): boolean {
  return !isFeatureRequest(issue) && issue.state_reason !== "not_planned";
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

/**
 * Fetches `issueNumber`'s comments and returns the newest one eligible to be
 * quoted as the resolution note — only OWNER/MEMBER/COLLABORATOR authors,
 * never the bot's own "Possible duplicate of" notice — sanitised and capped
 * at 600 characters. Returns null on any failure or when nothing qualifies.
 */
export async function fetchResolutionNote(
  issueNumber: number,
  deps: ClosureDeps = {},
): Promise<string | null> {
  const listComments = deps.listIssueComments ?? ghListIssueComments;
  let comments: IssueComment[];
  try {
    comments = await listComments(issueNumber);
  } catch {
    return null;
  }
  if (comments.length === 0) return null;

  // Walk newest-first; comments are returned oldest-first by GitHub.
  for (let i = comments.length - 1; i >= 0; i--) {
    const comment = comments[i];
    if (!ELIGIBLE_RESOLUTION_ASSOCIATIONS.has(comment.author_association)) continue;
    const isDupeNotice = comment.body.startsWith("Possible duplicate of #");
    if (isDupeNotice) continue;
    const trimmed = comment.body.trim();
    if (!trimmed) continue;
    const sanitized = sanitizeForPublic(trimmed);
    if (sanitized.length <= RESOLUTION_MAX_CHARS) return sanitized;
    return `${sanitized.slice(0, RESOLUTION_MAX_CHARS - 1)}…`;
  }
  return null;
}

/** The one-line closure announcement posted in the thread, with an optional quoted resolution note. */
export function buildCloseMessage(issue: RecentIssue, note: string | null = null): string {
  let base: string;
  if (issue.state_reason === "not_planned") {
    base = `Zev closed #${issue.number} without a change (not planned): ${issue.html_url}`;
  } else if (isFeatureRequest(issue)) {
    base = `✅ Shipped — Zev closed #${issue.number} as shipped: ${issue.html_url}`;
  } else {
    base = `✅ Fixed — Zev closed #${issue.number} as fixed: ${issue.html_url}`;
  }
  if (!note) return base;
  const quoted = note
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
  return `${base}\n${quoted}`;
}

/** The reopen announcement posted in the thread (D-11). */
export function buildReopenMessage(issue: RecentIssue): string {
  return `🔄 Reopened — Zev reopened #${issue.number}: ${issue.html_url}`;
}

/** The D-12 private #ops nudge text — never pings, since it's sent with allowedMentions: { parse: [] }. */
export function buildFixNudge(input: {
  issue: RecentIssue;
  threadLink: string;
  reporterId: string | null;
}): string {
  const reporterText = input.reporterId
    ? `reported by <@${input.reporterId}>`
    : "the reporter is no longer on record";
  return `Issue #${input.issue.number} fixed — ${reporterText} (thread: ${input.threadLink}). Grant Bug Hunter? Mention it in #changelog?`;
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
  listIssueComments?: typeof ghListIssueComments;
}

/** Sends the private, non-pinging D-12 fix nudge to #ops (or logs config_missing), then deletes the reporter. */
async function sendFixNudge(
  client: ClosureClient,
  store: BotStore,
  issue: RecentIssue,
  messageId: string,
  record: FeedbackRecord,
): Promise<void> {
  const opsChannelId = process.env.OPS_CHANNEL_ID;
  const reporterId = await store.getReporter(messageId);
  const threadLink = `https://discord.com/channels/${record.guild_id}/${record.channel_id}/${messageId}`;
  const nudgeText = buildFixNudge({ issue, threadLink, reporterId });

  if (!opsChannelId) {
    logEvent("config_missing", { capability: "ops" });
  } else {
    const opsChannel = await client.channels.fetch(opsChannelId).catch(() => null);
    if (!opsChannel) {
      logEvent("closure_sweep_error", { stage: "ops_channel_fetch", issue: issue.number });
    } else {
      try {
        await opsChannel.send({ content: nudgeText, allowedMentions: { parse: [] } });
      } catch {
        logEvent("closure_sweep_error", { stage: "fix_nudge_send", issue: issue.number });
      }
    }
  }

  await store.deleteReporter(messageId);
  logEvent("fix_nudge_sent", { reporter: reporterId ? "known" : "unknown" });
}

/**
 * The Discord message an issue came from, or null when the bot didn't file it.
 * An issue filed while the store was down has no record, so one is rebuilt
 * from the Discord link in the issue. Its reporter was never saved.
 */
async function resolveMessageId(store: BotStore, issue: RecentIssue): Promise<string | null> {
  const saved = await store.getMessageIdForIssue(issue.number);
  if (saved) return saved;

  const ref = discordRefFromBody(issue.body ?? "");
  if (!ref || ref.guildId !== PARSEFORGE_GUILD_ID) return null;
  if (await store.getFeedback(ref.messageId)) return null; // tracked by another issue

  const kind = kindFromLabels(issue.labels);
  await store.recordFeedback(ref.messageId, {
    issue_number: issue.number,
    channel_id: ref.channelId,
    guild_id: ref.guildId,
    source: "recovered",
    kind,
    filed_at: new Date().toISOString(),
    closure_announced_at: null,
  });
  logEvent("feedback_recovered", { kind });
  return ref.messageId;
}

async function processClosedIssue(
  client: ClosureClient,
  store: BotStore,
  issue: RecentIssue,
  deps: ClosureDeps,
): Promise<void> {
  const messageId = await resolveMessageId(store, issue);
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
    const note = await fetchResolutionNote(issue.number, deps);
    try {
      await channel.send({ content: buildCloseMessage(issue, note), allowedMentions: { parse: [] } });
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

    if (record.kind === "bug" && isFixedBug(issue)) {
      await sendFixNudge(client, store, issue, messageId, record);
    } else {
      await store.deleteReporter(messageId);
    }
  }
}

async function processReopenedIssue(
  client: ClosureClient,
  store: BotStore,
  issue: RecentIssue,
): Promise<void> {
  const messageId = await resolveMessageId(store, issue);
  if (!messageId) return; // not filed by this bot

  const record = await store.getFeedback(messageId);
  if (!record || !record.closure_announced_at) return; // never announced closed -> not a reopen

  const channel = await client.channels.fetch(record.channel_id).catch(() => null);
  if (!channel) {
    logEvent("closure_sweep_error", { stage: "channel_fetch", issue: issue.number });
    return;
  }

  try {
    await channel.send({ content: buildReopenMessage(issue), allowedMentions: { parse: [] } });
  } catch {
    logEvent("closure_sweep_error", { stage: "send_reopen", issue: issue.number });
    return;
  }

  if (channel.isThread?.()) {
    const currentName = channel.name ?? "";
    const stripped = currentName.replace(ALREADY_MARKED_RE, "");
    if (stripped !== currentName) {
      try {
        await channel.setName(stripped.slice(0, THREAD_NAME_MAX_CHARS));
      } catch {
        logEvent("thread_rename_failed", { issue: issue.number });
      }
    }
  }

  // Clear the closure stamp so the next close fires its own announcement.
  await store.markClosureAnnounced(messageId, "");
  logEvent("closure_reopened", { issue: issue.number });
}

/** Runs one closure sweep: lists closed+reopened issues, announces any this bot filed. */
export async function runClosureSweep(
  client: ClosureClient,
  deps: ClosureDeps = {},
): Promise<void> {
  const store = deps.store ?? getStore();
  if (!store) return;
  const listIssues = deps.listRecentIssues ?? ghListRecentIssues;

  const sinceIso = new Date(Date.now() - LOOKBACK_HOURS * 60 * 60 * 1000).toISOString();

  let closed: RecentIssue[] = [];
  try {
    closed = await listIssues("closed", sinceIso);
  } catch {
    logEvent("closure_sweep_error", { stage: "list_issues" });
  }

  for (const issue of closed) {
    try {
      await processClosedIssue(client, store, issue, deps);
    } catch {
      logEvent("closure_sweep_error", { stage: "process_issue", issue: issue.number });
    }
  }

  let open: RecentIssue[] = [];
  try {
    open = await listIssues("open", sinceIso);
  } catch {
    logEvent("closure_sweep_error", { stage: "list_open_issues" });
  }

  for (const issue of open) {
    try {
      await processReopenedIssue(client, store, issue);
    } catch {
      logEvent("closure_sweep_error", { stage: "process_reopen", issue: issue.number });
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
