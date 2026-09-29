// Feedback -> GitHub issue loop (D-01/D-03/D-09/D-10). Single filing entry
// point (`fileFeedback`) plus the forum-starter intake (`handleMessageCreate`)
// wired from `index.ts`. Ported from LootList+'s discord-bot/feedback.js —
// see 05.1-PATTERNS.md for the exact port map and the D-10 do-not-copy line.

import { BUG_LABELS } from "./util/constants.js";
import { createIssue as ghCreateIssue, GitHubError, type CreatedIssue } from "./util/github.js";
import { logEvent } from "./util/log.js";
import { sanitizeForPublic } from "./util/sanitize.js";
import { getStore, isStoreConfigured, type BotStore } from "./util/store.js";

// ─── Structural message type ─────────────────────────────────────────
// A subset of discord.js's `Message` shape — deliberately structural (not
// `import type { Message }`) so tests can pass plain fake objects. This
// module never reads the author's tag, username, global name or display
// name (D-10) — only the author's id, and only to hand to `setReporter`.

export interface FeedbackAttachment {
  name?: string | null;
  url: string;
}

export interface FeedbackChannel {
  id: string;
  parentId?: string | null;
  name?: string;
  isThread(): boolean;
  send(options: {
    content: string;
    allowedMentions?: { parse: string[]; repliedUser?: boolean };
  }): Promise<unknown>;
}

export interface FeedbackMessage {
  id: string;
  content: string;
  attachments: { size: number };
  guild: { id: string } | null;
  channel: FeedbackChannel;
  author: { id: string; bot?: boolean };
  createdAt: Date;
  react(emoji: string): Promise<unknown>;
}

// ─── Soft-gate on configuration ────────────────────────────────────────

const REQUIRED_VARS = ["GITHUB_TOKEN", "GITHUB_REPO", "FEEDBACK_CHANNEL_ID"];

let missingWarned = false;

function missingRequiredVars(): string[] {
  const missing = REQUIRED_VARS.filter((name) => !process.env[name]);
  if (!isStoreConfigured()) missing.push("KV_REST_API_URL/TOKEN");
  return missing;
}

/** True when every env var feedback needs is set and the store is configured. */
export function isFeedbackConfigured(): boolean {
  return missingRequiredVars().length === 0;
}

/** Logs one `config_missing` line the first time feedback is disabled. */
export function warnFeedbackMissingOnce(): void {
  if (missingWarned) return;
  missingWarned = true;
  logEvent("config_missing", {
    capability: "feedback",
    missing: missingRequiredVars().join(","),
  });
}

// ─── Forum-starter detection ────────────────────────────────────────────

/** A forum post's starter message has `message.id === message.channel.id`. */
export function isForumStarter(message: FeedbackMessage): boolean {
  return Boolean(message.channel?.isThread?.() && message.id === message.channel.id);
}

// ─── Issue title/body builders ─────────────────────────────────────────
// Take plain data only — never the message or its author — which is how
// D-10 (no reporter name ever reaches GitHub) holds structurally.

const TITLE_MAX_CHARS = 120;

export function buildIssueTitle(threadName: string): string {
  const sanitized = sanitizeForPublic(threadName);
  if (!sanitized) return "Discord feedback";
  return sanitized.slice(0, TITLE_MAX_CHARS);
}

function sourceLine(source: string): string {
  if (source === "forum") return "Posted in the #feedback forum";
  return "Posted in Discord";
}

export interface BuildIssueBodyInput {
  content: string;
  source: string;
  messageLink: string;
  postedAtIso: string;
  attachmentCount: number;
}

export function buildIssueBody(input: BuildIssueBodyInput): string {
  const sanitizedContent = sanitizeForPublic(input.content);
  const lines = [
    "## Description",
    sanitizedContent || "(no message text)",
    "",
    "## Details",
    `- **Source:** ${sourceLine(input.source)}`,
    "- **Reporter:** a Discord member",
    `- **Posted:** ${input.postedAtIso}`,
    `- **Discord link:** ${input.messageLink}`,
  ];
  if (input.attachmentCount > 0) {
    lines.push(
      `- **Attachments:** ${input.attachmentCount} attachment(s) — open the Discord link to view them`,
    );
  }
  lines.push("", "---", "*Filed by the ParseForge Discord bot*");
  return lines.join("\n");
}

function messageLinkFor(message: FeedbackMessage): string {
  const guildId = message.guild?.id ?? "@me";
  return `https://discord.com/channels/${guildId}/${message.channel.id}/${message.id}`;
}

function kindFromLabels(labels: string[]): string {
  return labels.includes("enhancement") ? "feature" : "bug";
}

// ─── Single filing entry point (dedupe, D-09) ──────────────────────────

export interface FileFeedbackInput {
  message: FeedbackMessage;
  source: string;
  labels: string[];
}

export interface FileFeedbackResult {
  issueNumber: number | null;
  deduped: boolean;
  inFlight?: boolean;
}

export interface FileFeedbackDeps {
  store?: BotStore | null;
  createIssue: (input: {
    title: string;
    body: string;
    labels: string[];
  }) => Promise<CreatedIssue>;
}

/**
 * The one function that may create a GitHub issue for a Discord feedback
 * item — every caller (`handleMessageCreate` today; the digest backfill and
 * reaction trigger in later plans) must go through this, never call
 * `util/github.ts`'s `createIssue` directly.
 */
export async function fileFeedback(
  input: FileFeedbackInput,
  deps: FileFeedbackDeps = { createIssue: ghCreateIssue },
): Promise<FileFeedbackResult | null> {
  const { message, source, labels } = input;

  // The author's tag, username, global name and display name are never read
  // anywhere in this module (D-10) — only the id, below, for `setReporter`.
  if (message.author?.bot) {
    logEvent("feedback_skipped", { reason: "bot_author" });
    return null;
  }
  if (!message.guild) {
    logEvent("feedback_skipped", { reason: "dm" });
    return null;
  }

  const store = deps.store ?? getStore();
  if (!store) {
    logEvent("feedback_skipped", { reason: "not_configured" });
    return null;
  }

  const existing = await store.getFeedback(message.id);
  if (existing) {
    return { issueNumber: existing.issue_number, deduped: true };
  }

  const forumStarter = isForumStarter(message);
  const text = message.content?.trim() ?? "";
  if (!text && message.attachments.size === 0 && !forumStarter) {
    logEvent("feedback_skipped", { reason: "empty" });
    return null;
  }

  // Claim before doing any GitHub work (D-09) — a repeated gateway event, a
  // restart, or two concurrent handlers for the same message all race this
  // one atomic set-if-absent; only the winner may call GitHub.
  const claimed = await store.claimFeedback(message.id);
  if (!claimed) {
    return { issueNumber: null, deduped: true, inFlight: true };
  }

  const title = forumStarter ? buildIssueTitle(message.channel.name ?? "") : buildIssueTitle(text);
  const messageLink = messageLinkFor(message);
  const body = buildIssueBody({
    content: text,
    source,
    messageLink,
    postedAtIso: message.createdAt.toISOString(),
    attachmentCount: message.attachments.size,
  });

  const kind = kindFromLabels(labels);

  let issue: CreatedIssue;
  try {
    issue = await deps.createIssue({ title, body, labels });
  } catch (err) {
    await store.releaseFeedbackClaim(message.id);
    const status = err instanceof GitHubError ? err.status : undefined;
    logEvent("feedback_error", { stage: "create_issue", status });
    return null;
  }

  await store.recordFeedback(message.id, {
    issue_number: issue.number,
    channel_id: message.channel.id,
    guild_id: message.guild.id,
    source,
    kind,
    filed_at: new Date().toISOString(),
    closure_announced_at: null,
  });
  await store.setReporter(message.id, message.author.id);

  try {
    await message.channel.send({
      content: `Thanks — this is tracked as #${issue.number} on GitHub: ${issue.html_url}. The issue is public; your name isn't on it.`,
      allowedMentions: { parse: [], repliedUser: false },
    });
  } catch {
    logEvent("feedback_error", { stage: "reply", status: undefined });
  }

  try {
    await message.react("✅");
  } catch {
    // Non-fatal — the bot may not have Add Reactions permission.
  }

  logEvent("feedback_filed", { source, kind, deduped: false });
  return { issueNumber: issue.number, deduped: false };
}

// ─── messageCreate wiring ───────────────────────────────────────────────

/**
 * `deps` defaults to the real store + GitHub client and is only ever
 * overridden in tests — production callers (`index.ts`) call this with no
 * second argument.
 */
export async function handleMessageCreate(
  message: FeedbackMessage,
  deps: FileFeedbackDeps = { createIssue: ghCreateIssue },
): Promise<void> {
  if (!isFeedbackConfigured()) {
    warnFeedbackMissingOnce();
    return;
  }
  if (message.author?.bot) return;

  const feedbackChannelId = process.env.FEEDBACK_CHANNEL_ID;
  const isForumPost =
    isForumStarter(message) && message.channel.parentId === feedbackChannelId;
  if (!isForumPost) return;

  await fileFeedback({ message, source: "forum", labels: BUG_LABELS }, deps);
}
