// Closure sweep (D-11/D-12): polls GitHub for recently-closed and
// recently-reopened `discord-source` issues and, for each one this bot
// filed, posts a reply in the original thread and retitles it — exactly
// once per transition. A bug closed as fixed also gets a private, one-time,
// non-pinging nudge in #ops (D-12) — granting the role and posting
// #changelog stay Zev's manual calls. Ported from LootList+'s
// discord-bot/closures.js — see 05.1-PATTERNS.md.
//
// The store remembers what was announced. When it isn't answering, a close
// still reaches a thread: the issue names the thread, and the thread's own
// messages show whether this close was posted (`announceWithoutStore`).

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
const THREAD_HISTORY_LIMIT = 100;
// GitHub stamps the close and Discord stamps the post, on two clocks.
const CLOCK_SLACK_MS = 60_000;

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

/** In every close announcement, and how the bot knows one of its own in a thread. */
export function closeMarker(issueNumber: number): string {
  return `Zev closed #${issueNumber} `;
}

/** The one-line closure announcement posted in the thread, with an optional quoted resolution note. */
export function buildCloseMessage(issue: RecentIssue, note: string | null = null): string {
  const closed = closeMarker(issue.number);
  let base: string;
  if (issue.state_reason === "not_planned") {
    base = `${closed}without a change (not planned): ${issue.html_url}`;
  } else if (isFeatureRequest(issue)) {
    base = `✅ Shipped — ${closed}as shipped: ${issue.html_url}`;
  } else {
    base = `✅ Fixed — ${closed}as fixed: ${issue.html_url}`;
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

export interface ClosureMessage {
  content?: string;
  createdTimestamp: number;
  author?: { bot?: boolean } | null;
}

export interface ClosureChannel {
  isThread?(): boolean;
  name?: string;
  /** The channel's latest messages, newest first. Not every test fake has them. */
  messages?: {
    fetch(options: { limit: number }): Promise<{ values(): Iterable<ClosureMessage> }>;
  };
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
  /** Closes announced without the store: issue number to its `closed_at`. Lost on a restart. */
  announced?: Map<number, string>;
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

/**
 * Whether this close is already posted in the thread. Null means the channel
 * can't say: it isn't a thread, or its messages can't be read. A close message
 * from before `closed_at` belongs to an earlier close of the same issue.
 */
async function closePostedInThread(
  channel: ClosureChannel,
  issue: RecentIssue,
): Promise<boolean | null> {
  if (!channel.isThread?.() || !channel.messages) return null;

  let messages: { values(): Iterable<ClosureMessage> };
  try {
    messages = await channel.messages.fetch({ limit: THREAD_HISTORY_LIMIT });
  } catch {
    return null;
  }

  const closedAt = issue.closed_at ? Date.parse(issue.closed_at) : Number.NaN;
  const marker = closeMarker(issue.number);
  for (const message of messages.values()) {
    if (!message.author?.bot || !message.content?.includes(marker)) continue;
    if (Number.isNaN(closedAt) || message.createdTimestamp >= closedAt - CLOCK_SLACK_MS) return true;
  }
  return false;
}

/** Puts the outcome in front of a thread's title. A plain channel has no title to change. */
async function retitleForClose(channel: ClosureChannel, issue: RecentIssue): Promise<void> {
  if (!channel.isThread?.()) return;
  const currentName = channel.name ?? "";
  const newName = applyTitlePrefix(currentName, resolveTitlePrefix(issue));
  if (newName === currentName) return;
  try {
    await channel.setName(newName);
  } catch {
    // Discord's undocumented thread-rename rate limit, or a permission
    // gap — non-fatal, the closure message already posted.
    logEvent("thread_rename_failed", { issue: issue.number });
  }
}

const announcedInMemory = new Map<number, string>();

/**
 * Announces a close with no store to read or write. Only a thread can take
 * this: the issue's Discord link names it, and its messages are the record of
 * what was posted. A report filed from a plain channel waits for the store, and
 * so does the #ops nudge, which needs the reporter the store holds.
 */
async function announceWithoutStore(
  client: ClosureClient,
  issue: RecentIssue,
  deps: ClosureDeps,
): Promise<void> {
  const announced = deps.announced ?? announcedInMemory;
  const closeKey = issue.closed_at ?? "";
  if (announced.get(issue.number) === closeKey) return;

  const ref = discordRefFromBody(issue.body ?? "");
  if (!ref || ref.guildId !== PARSEFORGE_GUILD_ID) return; // not filed by this bot

  const channel = await client.channels.fetch(ref.channelId).catch(() => null);
  if (!channel) {
    logEvent("closure_sweep_error", { stage: "channel_fetch", issue: issue.number });
    return;
  }

  const posted = await closePostedInThread(channel, issue);
  if (posted === null) {
    // Posting blind could repeat the announcement every sweep.
    logEvent("closure_deferred", {
      issue: issue.number,
      reason: channel.isThread?.() ? "history_unreadable" : "not_a_thread",
    });
    return;
  }

  if (!posted) {
    const note = await fetchResolutionNote(issue.number, deps);
    try {
      await channel.send({ content: buildCloseMessage(issue, note), allowedMentions: { parse: [] } });
    } catch {
      logEvent("closure_sweep_error", { stage: "send", issue: issue.number });
      return;
    }
    logEvent("closure_announced", {
      kind: kindFromLabels(issue.labels),
      reason: issue.state_reason ?? "completed",
      store: "down",
    });
  }

  announced.set(issue.number, closeKey);
  await retitleForClose(channel, issue);
}

async function processClosedIssue(
  client: ClosureClient,
  store: BotStore,
  issue: RecentIssue,
  deps: ClosureDeps,
): Promise<void> {
  let record: FeedbackRecord | null;
  let messageId: string | null;
  try {
    messageId = await resolveMessageId(store, issue);
    if (!messageId) return; // not filed by this bot
    record = await store.getFeedback(messageId);
  } catch {
    await announceWithoutStore(client, issue, deps);
    return;
  }
  if (!record) return;

  const alreadyAnnounced = Boolean(record.closure_announced_at);

  const channel = await client.channels.fetch(record.channel_id).catch(() => null);
  if (!channel) {
    logEvent("closure_sweep_error", { stage: "channel_fetch", issue: issue.number });
    return;
  }

  // A close announced while the store was down is in the thread and not in
  // the record. It isn't posted twice; the record and the nudge catch up below.
  const postedWithoutStore = !alreadyAnnounced && (await closePostedInThread(channel, issue)) === true;

  if (!alreadyAnnounced && !postedWithoutStore) {
    const note = await fetchResolutionNote(issue.number, deps);
    try {
      await channel.send({ content: buildCloseMessage(issue, note), allowedMentions: { parse: [] } });
    } catch {
      logEvent("closure_sweep_error", { stage: "send", issue: issue.number });
      return;
    }
  }

  await retitleForClose(channel, issue);

  if (!alreadyAnnounced) {
    await store.markClosureAnnounced(messageId, new Date().toISOString());
    if (!postedWithoutStore) {
      logEvent("closure_announced", {
        kind: record.kind,
        reason: issue.state_reason ?? "completed",
      });
    }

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
