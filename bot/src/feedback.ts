// Feedback -> GitHub issue loop (D-01/D-03/D-04/D-09/D-10). Single filing
// entry point (`fileFeedback`) plus forum-starter intake
// (`handleMessageCreate`) and Zev's reaction intake (`handleReactionAdd`),
// both wired from `index.ts`. Ported from LootList+'s discord-bot/feedback.js
// — see 05.1-PATTERNS.md for the exact port map and the D-10 do-not-copy line.

import { askClaude as realAskClaude, type AskClaudeInput } from "./util/anthropic.js";
import { BUG_LABELS, DEVELOPER_ROLE_ID, FEATURE_LABELS, PARSEFORGE_GUILD_ID } from "./util/constants.js";
import {
  addIssueComment as ghAddIssueComment,
  createIssue as ghCreateIssue,
  GitHubError,
  listOpenIssues as ghListOpenIssues,
  replaceIssueLabels as ghReplaceIssueLabels,
  type CreatedIssue,
  type OpenIssue,
} from "./util/github.js";
import { logEvent } from "./util/log.js";
import { sanitizeForPublic } from "./util/sanitize.js";
import { getStore, isStoreConfigured, type BotStore } from "./util/store.js";

// ─── Structural message type ─────────────────────────────────────────
// A subset of discord.js's `Message`/`MessageReaction` shape — deliberately
// structural (not `import type { Message }`) so tests can pass plain fake
// objects. This module never reads the author's tag, username, global name
// or display name (D-10) — only the author's id, and only to hand to
// `setReporter`.

export interface FeedbackAttachment {
  name?: string | null;
  url: string;
}

export interface ForumTag {
  id: string;
  name: string;
}

export interface FeedbackChannel {
  id: string;
  parentId?: string | null;
  name?: string;
  /** The forum thread's applied tag ids (D-04 Feature-tag detection). */
  appliedTags?: string[];
  /** The parent forum channel, whose `availableTags` names each tag id. */
  parent?: { availableTags?: ForumTag[] } | null;
  isThread(): boolean;
  send(options: {
    content: string;
    allowedMentions?: { parse: string[]; repliedUser?: boolean };
  }): Promise<unknown>;
}

export interface ReactorMember {
  roles: { cache: { has(roleId: string): boolean } };
}

export interface FeedbackGuild {
  id: string;
  members?: { fetch(userId: string): Promise<ReactorMember | null> };
}

export interface FeedbackMessage {
  id: string;
  content: string;
  attachments: { size: number };
  guild: FeedbackGuild | null;
  channel: FeedbackChannel;
  author: { id: string; bot?: boolean };
  createdAt: Date;
  react(emoji: string): Promise<unknown>;
  /** Present and `true` on an uncached reaction's message — must be fetched. */
  partial?: boolean;
  fetch?(): Promise<unknown>;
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

/** Bug labels, unless the thread's parent forum has a tag named "Feature" and it's applied (D-04). */
export function forumLabelsFor(message: FeedbackMessage): string[] {
  const channel = message.channel;
  const featureTag = channel.parent?.availableTags?.find((tag) => tag.name === "Feature");
  if (featureTag && channel.appliedTags?.includes(featureTag.id)) {
    return FEATURE_LABELS;
  }
  return BUG_LABELS;
}

// ─── Reactor allowlist (D-09) ───────────────────────────────────────────

/** Only a member holding `DEVELOPER_ROLE_ID` may trigger reaction-based filing — no admin fallback. */
export function isAllowedReactor(member: ReactorMember | null | undefined): boolean {
  if (!member) return false;
  return member.roles.cache.has(DEVELOPER_ROLE_ID);
}

const EMOJI_LABELS: Record<string, string[]> = {
  "🐛": BUG_LABELS,
  "💡": FEATURE_LABELS,
};

// ─── Issue title/body builders ─────────────────────────────────────────
// Take plain data only — never the message or its author — which is how
// D-10 (no reporter name ever reaches GitHub) holds structurally.

const TITLE_MAX_CHARS = 120;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const GENERATED_TITLE_MAX_CHARS = 100;
const TITLE_FALLBACK_MAX_CHARS = 80;
const TITLE_INPUT_MAX_CHARS = 2000;

export function buildIssueTitle(threadName: string): string {
  const sanitized = sanitizeForPublic(threadName);
  if (!sanitized) return "Discord feedback";
  return sanitized.slice(0, TITLE_MAX_CHARS);
}

function fallbackTitle(sanitizedText: string): string {
  if (!sanitizedText) return "Discord feedback";
  if (sanitizedText.length <= TITLE_FALLBACK_MAX_CHARS) return sanitizedText;
  return `${sanitizedText.slice(0, TITLE_FALLBACK_MAX_CHARS - 1)}…`;
}

/**
 * Asks Claude for a concise (<=10 word) title from sanitised, capped input.
 * Falls back to the first 80 sanitised characters (ellipsis when cut) on a
 * null or empty answer — never throws.
 */
export async function generateTitle(text: string, deps: FileFeedbackDeps = {}): Promise<string> {
  const sanitizedInput = sanitizeForPublic(text).slice(0, TITLE_INPUT_MAX_CHARS);
  const fallback = fallbackTitle(sanitizedInput);
  if (!sanitizedInput) return fallback;

  const ask = deps.askClaude ?? realAskClaude;
  const answer = await ask({
    purpose: "title",
    prompt: `Generate a concise ticket title (max 10 words) for this Discord feedback message. Return ONLY the title, no quotes or extra text.\n\nMessage: ${sanitizedInput}`,
    maxTokens: 1024,
    effort: "low",
  });
  if (!answer) return fallback;

  const sanitizedAnswer = sanitizeForPublic(answer).slice(0, GENERATED_TITLE_MAX_CHARS);
  return sanitizedAnswer || fallback;
}

function sourceLine(source: string, channelName?: string): string {
  if (source === "forum") return "Posted in the #feedback forum";
  if (source === "reaction") return `Flagged by Zev from #${channelName ?? "a channel"}`;
  return "Posted in Discord";
}

export interface BuildIssueBodyInput {
  content: string;
  source: string;
  messageLink: string;
  postedAtIso: string;
  attachmentCount: number;
  channelName?: string;
}

export function buildIssueBody(input: BuildIssueBodyInput): string {
  const sanitizedContent = sanitizeForPublic(input.content);
  const lines = [
    "## Description",
    sanitizedContent || "(no message text)",
    "",
    "## Details",
    `- **Source:** ${sourceLine(input.source, input.channelName)}`,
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

// ─── Duplicate detection (LootList+ parity) ────────────────────────────

export interface DuplicateMatch {
  number: number;
  title: string;
  html_url: string;
}

function stripIssueMeta(body: string): string {
  return (body || "").split("\n## Details")[0].replace(/^## Description\n/, "").trim();
}

/**
 * Asks Claude whether `{title, body}` duplicates an existing open issue of
 * the same kind. Conservative — any failure (no issues, no API key, a bad
 * answer) returns null rather than guessing.
 */
export async function findDuplicate(
  input: { title: string; body: string; kind: string },
  deps: FileFeedbackDeps = {},
): Promise<DuplicateMatch | null> {
  const kindLabel = input.kind === "feature" ? "enhancement" : "bug";
  const listIssues = deps.listOpenIssues ?? ghListOpenIssues;

  let issues: OpenIssue[];
  try {
    issues = await listIssues([kindLabel, "discord-source"]);
  } catch {
    return null;
  }
  if (issues.length === 0) return null;

  const candidates = issues
    .map(
      (issue) =>
        `#${issue.number} — ${issue.title}\n   ${stripIssueMeta(issue.body).slice(0, 200).replace(/\n/g, " ")}`,
    )
    .join("\n");
  const newSnippet = stripIssueMeta(input.body).slice(0, 500);

  const prompt = `You are checking whether a new ${kindLabel === "enhancement" ? "feature request" : "bug report"} duplicates an existing open issue.

NEW REPORT:
Title: ${input.title}
${newSnippet}

EXISTING OPEN ISSUES (number — title and snippet):
${candidates}

Return ONLY the issue number (e.g. "42") if the new report is clearly a duplicate of one of them. Return ONLY the word "none" if no existing issue is a clear duplicate. Be conservative — when in doubt, return "none".`;

  const ask = deps.askClaude ?? realAskClaude;
  const answer = await ask({ purpose: "duplicate_check", prompt, maxTokens: 1024, effort: "low" });
  if (!answer) return null;

  const text = answer.trim().toLowerCase();
  if (!text || text.startsWith("none")) return null;
  const num = parseInt(text.match(/\d+/)?.[0] ?? "", 10);
  if (!num) return null;

  const match = issues.find((issue) => issue.number === num);
  if (!match) return null;
  return { number: match.number, title: match.title, html_url: `${match.html_url}` };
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
  createIssue?: (input: { title: string; body: string; labels: string[] }) => Promise<CreatedIssue>;
  askClaude?: (input: AskClaudeInput) => Promise<string | null>;
  listOpenIssues?: (labels: string[]) => Promise<OpenIssue[]>;
  addIssueComment?: (issueNumber: number, body: string) => Promise<void>;
  replaceIssueLabels?: (issueNumber: number, labels: string[]) => Promise<void>;
}

/**
 * The one function that may create a GitHub issue for a Discord feedback
 * item — every caller (`handleMessageCreate`, `handleReactionAdd`, and the
 * digest backfill) must go through this, never call `util/github.ts`'s
 * `createIssue` directly.
 */
export async function fileFeedback(
  input: FileFeedbackInput,
  deps: FileFeedbackDeps = {},
): Promise<FileFeedbackResult | null> {
  const { message, source, labels } = input;
  const createIssueFn = deps.createIssue ?? ghCreateIssue;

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

  const title = forumStarter
    ? buildIssueTitle(message.channel.name ?? "")
    : await generateTitle(text, deps);
  const messageLink = messageLinkFor(message);
  const body = buildIssueBody({
    content: text,
    source,
    messageLink,
    postedAtIso: message.createdAt.toISOString(),
    attachmentCount: message.attachments.size,
    channelName: message.channel.name,
  });

  const kind = kindFromLabels(labels);
  const duplicate = await findDuplicate({ title, body, kind }, deps);

  let issue: CreatedIssue;
  try {
    issue = await createIssueFn({ title, body, labels });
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

  if (duplicate) {
    const addComment = deps.addIssueComment ?? ghAddIssueComment;
    try {
      await addComment(
        issue.number,
        `Possible duplicate of #${duplicate.number} — flagged automatically by the ParseForge Discord bot. Close as duplicate if confirmed.`,
      );
    } catch {
      logEvent("feedback_error", { stage: "duplicate_comment", status: undefined });
    }
  }

  try {
    const duplicateLine = duplicate
      ? `\nPossibly the same as #${duplicate.number}: ${duplicate.title} — ${duplicate.html_url}`
      : "";
    await message.channel.send({
      content: `Thanks — this is tracked as #${issue.number} on GitHub: ${issue.html_url}. The issue is public; your name isn't on it.${duplicateLine}`,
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

  // Record the filing for the daily digest (D-01). The flat key is the
  // audit trail of every filing regardless of source; the per-source key
  // lets the digest count each source's 24h total with sortedCount (a
  // sorted set can only be counted by score, not filtered by member, so a
  // single flat key can't yield a per-source split on its own).
  const nowMs = Date.now();
  const thirtyDaysAgo = nowMs - THIRTY_DAYS_MS;
  await store.sortedAdd(["feedback", "filed"], nowMs, `${source}:${message.id}`);
  await store.sortedTrimBefore(["feedback", "filed"], thirtyDaysAgo);
  await store.sortedAdd(["feedback", "filed", source], nowMs, message.id);
  await store.sortedTrimBefore(["feedback", "filed", source], thirtyDaysAgo);

  logEvent("feedback_filed", { source, kind, deduped: false });
  return { issueNumber: issue.number, deduped: false };
}

// ─── messageCreate wiring (forum intake) ────────────────────────────────

/**
 * `deps` defaults to the real store + GitHub + Claude clients and is only
 * ever overridden in tests — production callers (`index.ts`) call this with
 * no second argument.
 */
export async function handleMessageCreate(
  message: FeedbackMessage,
  deps: FileFeedbackDeps = {},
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

  await fileFeedback({ message, source: "forum", labels: forumLabelsFor(message) }, deps);
}

// ─── messageReactionAdd wiring (Zev's 🐛/💡 from any channel, D-09) ─────

export interface ReactionLike {
  emoji: { name: string | null };
  partial?: boolean;
  message: FeedbackMessage;
  fetch(): Promise<unknown>;
}

export interface ReactionUserLike {
  id: string;
  bot?: boolean;
}

/**
 * Zev reacting 🐛/💡 on any message in the guild files or re-classifies
 * feedback, same entry point as the forum intake (D-09). Only a reactor
 * holding `DEVELOPER_ROLE_ID` counts — no Administrator fallback.
 */
export async function handleReactionAdd(
  reaction: ReactionLike,
  user: ReactionUserLike,
  deps: FileFeedbackDeps = {},
): Promise<void> {
  if (user.bot) return;

  if (reaction.partial) {
    try {
      await reaction.fetch();
    } catch {
      logEvent("feedback_skipped", { reason: "reaction_fetch_failed" });
      return;
    }
  }

  const labels = EMOJI_LABELS[reaction.emoji.name ?? ""];
  if (!labels) return;

  const message = reaction.message;
  if (message.partial) {
    try {
      await message.fetch?.();
    } catch {
      logEvent("feedback_skipped", { reason: "message_fetch_failed" });
      return;
    }
  }

  if (!message.guild) return;
  if (message.guild.id !== PARSEFORGE_GUILD_ID) return;
  if (message.author?.bot) return;

  if (!isFeedbackConfigured()) {
    warnFeedbackMissingOnce();
    return;
  }

  const member = (await message.guild.members?.fetch(user.id).catch(() => null)) ?? null;
  if (!isAllowedReactor(member)) {
    logEvent("feedback_skipped", { reason: "reactor_not_allowed" });
    return;
  }

  const store = deps.store ?? getStore();
  if (!store) {
    logEvent("feedback_skipped", { reason: "not_configured" });
    return;
  }

  const kind = kindFromLabels(labels);
  const existing = await store.getFeedback(message.id);
  if (existing) {
    if (existing.kind === kind) return; // already filed as this kind — no-op

    const replaceLabels = deps.replaceIssueLabels ?? ghReplaceIssueLabels;
    try {
      await replaceLabels(existing.issue_number, labels);
    } catch (err) {
      const status = err instanceof GitHubError ? err.status : undefined;
      logEvent("feedback_error", { stage: "relabel", status });
      return;
    }
    await store.recordFeedback(message.id, { ...existing, kind });
    logEvent("feedback_relabeled", { kind });
    return;
  }

  await fileFeedback({ message, source: "reaction", labels }, deps);
}
