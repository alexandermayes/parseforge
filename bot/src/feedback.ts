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
  DISCORD_ISSUES_PER_PAGE,
  GitHubError,
  listDiscordIssues as ghListDiscordIssues,
  listOpenIssues as ghListOpenIssues,
  replaceIssueLabels as ghReplaceIssueLabels,
  type CreatedIssue,
  type DiscordIssue,
  type OpenIssue,
} from "./util/github.js";
import { logEvent } from "./util/log.js";
import { sanitizeForPublic } from "./util/sanitize.js";
import { getStore, isStoreConfigured, tryStore, type BotStore } from "./util/store.js";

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
  reply(options: {
    content: string;
    allowedMentions?: { parse: string[]; repliedUser?: boolean };
    failIfNotExists?: boolean;
  }): Promise<unknown>;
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
 * Title for a message Zev flagged that carries no text the bot can read (an
 * image, a sticker, a forward). Takes the channel name only, so nothing about
 * the author can reach the title (D-10).
 */
export function fallbackReportTitle(channelName?: string): string {
  const channel = sanitizeForPublic(channelName ?? "");
  return channel ? `Discord report in #${channel}`.slice(0, TITLE_MAX_CHARS) : "Discord feedback";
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
  if (source === "reaction") return `Flagged by Zev from #${sanitizeForPublic(channelName ?? "a channel")}`;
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
    sanitizedContent || "(no message text the bot could read — see the Discord link below)",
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

export function kindFromLabels(labels: string[]): string {
  return labels.includes("enhancement") ? "feature" : "bug";
}

// ─── Finding an issue by its Discord message ───────────────────────────
// Every issue carries its message's link, so GitHub knows what was filed even
// when the store doesn't.

export interface DiscordRef {
  guildId: string;
  channelId: string;
  messageId: string;
}

const DISCORD_LINK_LINE_RE =
  /^- \*\*Discord link:\*\* https:\/\/discord\.com\/channels\/([^/\s]+)\/([^/\s]+)\/([^/\s]+)$/m;

/**
 * Reads the Discord link back out of an issue `buildIssueBody` wrote. Only the
 * bot's own Details section counts: member text can hold a line that looks the
 * same, but `sanitizeForPublic` escapes headings, so it can't open a section.
 */
export function discordRefFromBody(body: string): DiscordRef | null {
  const sections = body.replace(/\r\n/g, "\n").split("\n## Details\n");
  if (sections.length < 2) return null;
  const match = sections[sections.length - 1].match(DISCORD_LINK_LINE_RE);
  return match ? { guildId: match[1], channelId: match[2], messageId: match[3] } : null;
}

const MAX_ISSUE_PAGES = 10;

/** The issue already filed for this message, or null. Throws when GitHub doesn't answer. */
async function findFiledIssue(
  message: FeedbackMessage,
  deps: FileFeedbackDeps,
): Promise<DiscordIssue | null> {
  const listIssues = deps.listDiscordIssues ?? ghListDiscordIssues;
  for (let page = 1; page <= MAX_ISSUE_PAGES; page += 1) {
    const issues = await listIssues(page);
    const match = issues.find((issue) => discordRefFromBody(issue.body)?.messageId === message.id);
    if (match) return match;
    if (issues.length < DISCORD_ISSUES_PER_PAGE) return null;
  }
  return null;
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
  /** What an already filed message is filed as (`bug` or `feature`). */
  kind?: string;
  inFlight?: boolean;
}

export interface FileFeedbackDeps {
  store?: BotStore | null;
  createIssue?: (input: { title: string; body: string; labels: string[] }) => Promise<CreatedIssue>;
  askClaude?: (input: AskClaudeInput) => Promise<string | null>;
  listOpenIssues?: (labels: string[]) => Promise<OpenIssue[]>;
  listDiscordIssues?: (page: number) => Promise<DiscordIssue[]>;
  addIssueComment?: (issueNumber: number, body: string) => Promise<void>;
  replaceIssueLabels?: (issueNumber: number, labels: string[]) => Promise<void>;
}

// Messages this process is filing right now. The store's claim covers two
// processes at once (a deploy overlap); this covers two events in one process
// when the store can't.
const filingNow = new Set<string>();

/**
 * The one function that may create a GitHub issue for a Discord feedback
 * item — every caller (`handleMessageCreate`, `handleReactionAdd`, and the
 * digest backfill) must go through this, never call `util/github.ts`'s
 * `createIssue` directly.
 *
 * The store is a convenience here, not a requirement: with it down, GitHub
 * answers whether the message was already filed. Null means nothing was filed.
 */
export async function fileFeedback(
  input: FileFeedbackInput,
  deps: FileFeedbackDeps = {},
): Promise<FileFeedbackResult | null> {
  const messageId = input.message.id;
  if (filingNow.has(messageId)) return { issueNumber: null, deduped: true, inFlight: true };
  filingNow.add(messageId);
  try {
    return await fileOnce(input, deps);
  } finally {
    filingNow.delete(messageId);
  }
}

async function fileOnce(
  input: FileFeedbackInput,
  deps: FileFeedbackDeps,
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

  const saved = await tryStore("read", () => store.getFeedback(message.id));
  if (saved.ok && saved.value) {
    return { issueNumber: saved.value.issue_number, deduped: true, kind: saved.value.kind };
  }

  const forumStarter = isForumStarter(message);
  const text = message.content?.trim() ?? "";
  // Zev picked a flagged message by hand, so it's filed even when the bot can
  // read nothing in it: the Discord link still leads to the report. Any other
  // blank message is dropped (LootList+ parity: `decideReportHandling`).
  const blankFlagged = source === "reaction" && !text && !forumStarter;
  if (!text && message.attachments.size === 0 && !forumStarter && !blankFlagged) {
    logEvent("feedback_skipped", { reason: "empty" });
    return null;
  }

  const kind = kindFromLabels(labels);
  const newRecord = (issueNumber: number, recordKind: string) => ({
    issue_number: issueNumber,
    channel_id: message.channel.id,
    guild_id: message.guild!.id,
    source,
    kind: recordKind,
    filed_at: new Date().toISOString(),
    closure_announced_at: null,
  });

  // Asked even when the store answers: a message filed while it was down has
  // an issue and no record.
  let githubAnswered = true;
  try {
    const filed = await findFiledIssue(message, deps);
    if (filed) {
      const filedKind = kindFromLabels(filed.labels);
      await tryStore("record", () =>
        store.recordFeedback(message.id, newRecord(filed.number, filedKind)),
      );
      return { issueNumber: filed.number, deduped: true, kind: filedKind };
    }
  } catch (err) {
    githubAnswered = false;
    const status = err instanceof GitHubError ? err.status : undefined;
    logEvent("feedback_error", { stage: "find_filed", status });
  }

  // Claim before creating anything (D-09) — a repeated gateway event, a
  // restart, or two concurrent handlers for the same message all race this
  // one atomic set-if-absent; only the winner may create the issue.
  const claim = await tryStore("claim", () => store.claimFeedback(message.id));
  if (claim.ok && !claim.value) {
    return { issueNumber: null, deduped: true, inFlight: true };
  }
  const releaseClaim = () => tryStore("release", () => store.releaseFeedbackClaim(message.id));

  // Neither side can say whether this was filed already, so don't guess.
  if (!githubAnswered && !(saved.ok && claim.ok)) {
    if (claim.ok) await releaseClaim();
    return null;
  }

  let title: string;
  if (forumStarter) title = buildIssueTitle(message.channel.name ?? "");
  else if (blankFlagged) title = fallbackReportTitle(message.channel.name);
  else title = await generateTitle(text, deps);
  const messageLink = messageLinkFor(message);
  const body = buildIssueBody({
    content: text,
    source,
    messageLink,
    postedAtIso: message.createdAt.toISOString(),
    attachmentCount: message.attachments.size,
    channelName: message.channel.name,
  });

  // With no text there is nothing to compare, only a title every blank report
  // from that channel shares.
  const duplicate = blankFlagged ? null : await findDuplicate({ title, body, kind }, deps);

  let issue: CreatedIssue;
  try {
    issue = await createIssueFn({ title, body, labels });
  } catch (err) {
    await releaseClaim();
    const status = err instanceof GitHubError ? err.status : undefined;
    logEvent("feedback_error", { stage: "create_issue", status });
    return null;
  }

  // The issue exists from here on, so a store failure can't be a filing
  // failure. The closure sweep rebuilds a missing record from the issue.
  await tryStore("record", async () => {
    await store.recordFeedback(message.id, newRecord(issue.number, kind));
    await store.setReporter(message.id, message.author.id);
  });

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
    const confirmation = {
      content: `Thanks — this is tracked as #${issue.number} on GitHub: ${issue.html_url}. The issue is public; your name isn't on it.${duplicateLine}`,
      allowedMentions: { parse: [], repliedUser: false },
    };
    // A forum post has its thread to itself. Anywhere else the confirmation
    // has to be a reply, or nobody can tell which message was filed.
    if (forumStarter) await message.channel.send(confirmation);
    else await message.reply({ ...confirmation, failIfNotExists: false });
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
  await tryStore("count", async () => {
    await store.sortedAdd(["feedback", "filed"], nowMs, `${source}:${message.id}`);
    await store.sortedTrimBefore(["feedback", "filed"], thirtyDaysAgo);
    await store.sortedAdd(["feedback", "filed", source], nowMs, message.id);
    await store.sortedTrimBefore(["feedback", "filed", source], thirtyDaysAgo);
  });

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

/** Answers a reaction that came to nothing, so silence never has to be interpreted. */
async function replyFailure(message: FeedbackMessage, problem: string): Promise<void> {
  try {
    await message.reply({
      content: `${problem} Remove your reaction and add it again in a few minutes.`,
      allowedMentions: { parse: [], repliedUser: false },
      failIfNotExists: false,
    });
  } catch {
    logEvent("feedback_error", { stage: "reply", status: undefined });
  }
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

  let result: FileFeedbackResult | null = null;
  try {
    result = await fileFeedback({ message, source: "reaction", labels }, deps);
  } catch {
    logEvent("feedback_error", { stage: "unhandled", status: undefined });
  }
  if (!result) {
    await replyFailure(message, "I couldn't file this on GitHub.");
    return;
  }

  // Already filed: the same emoji again is a no-op, the other one relabels.
  const kind = kindFromLabels(labels);
  const { issueNumber } = result;
  if (!result.deduped || issueNumber === null || result.kind === kind) return;

  const replaceLabels = deps.replaceIssueLabels ?? ghReplaceIssueLabels;
  try {
    await replaceLabels(issueNumber, labels);
  } catch (err) {
    const status = err instanceof GitHubError ? err.status : undefined;
    logEvent("feedback_error", { stage: "relabel", status });
    await replyFailure(message, `I couldn't change the labels on #${issueNumber}.`);
    return;
  }
  await tryStore("record", async () => {
    const record = await store.getFeedback(message.id);
    if (record) await store.recordFeedback(message.id, { ...record, kind });
  });
  logEvent("feedback_relabeled", { kind });
}
