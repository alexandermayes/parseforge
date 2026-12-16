// ✅/🗑️ review of a drafted help article in `#ops` (D-15). Only a
// `Developer`-role reaction on a message mapped to a still-`pending_review`
// article in `OPS_CHANNEL_ID` does anything — ported from LootList+'s
// discord-bot/help-review.js onto this bot's Redis-backed KB (see
// 05.1-PATTERNS.md).

import { EmbedBuilder } from "discord.js";
import { isAllowedReactor, type ReactorMember } from "./feedback.js";
import {
  archiveArticle,
  articleIdForReviewMessage,
  getArticle,
  publishArticle,
  type HelpKbDeps,
} from "./help-kb.js";
import { logEvent } from "./util/log.js";

const REVIEW_APPROVE_EMOJI = "✅";
const REVIEW_REJECT_EMOJI = "🗑️";

export interface HelpReviewEmbedData {
  color?: number;
  title?: string;
  description?: string;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
}

export interface HelpReviewEmbedLike {
  data: HelpReviewEmbedData;
}

export interface HelpReviewGuild {
  id: string;
  members?: { fetch(userId: string): Promise<ReactorMember | null> };
}

export interface HelpReviewMessage {
  id: string;
  channelId: string;
  guild: HelpReviewGuild | null;
  embeds: HelpReviewEmbedLike[];
  partial?: boolean;
  fetch?(): Promise<unknown>;
  edit(opts: { embeds: EmbedBuilder[] }): Promise<unknown>;
}

export interface HelpReviewReactionLike {
  emoji: { name: string | null };
  partial?: boolean;
  message: HelpReviewMessage;
  fetch(): Promise<unknown>;
}

export interface HelpReviewUserLike {
  id: string;
  bot?: boolean;
}

function footerFor(approve: boolean): string {
  return approve ? "✅ Published by Zev — now searchable via /help." : "🗑️ Discarded by Zev.";
}

/** Re-renders the review message's embed with the same content, but the decision footer. */
function rebuildEmbed(original: HelpReviewEmbedLike | undefined, footerText: string): EmbedBuilder {
  const embed = new EmbedBuilder();
  const data = original?.data;
  if (data?.color !== undefined) embed.setColor(data.color);
  if (data?.title) embed.setTitle(data.title);
  if (data?.description) embed.setDescription(data.description);
  if (data?.fields && data.fields.length > 0) embed.addFields(data.fields);
  embed.setFooter({ text: footerText });
  return embed;
}

/**
 * A reactor's ✅/🗑️ on an `#ops` review message publishes or archives the
 * draft it maps to — ignoring any other emoji, any channel but
 * `OPS_CHANNEL_ID`, any message not mapped to a still-`pending_review`
 * article, and any reactor without the `Developer` role (same allowlist as
 * Zev's feedback reactions, D-09). Never throws.
 */
export async function handleHelpReviewReaction(
  reaction: HelpReviewReactionLike,
  user: HelpReviewUserLike,
  deps: HelpKbDeps = {},
): Promise<void> {
  if (user.bot) return;

  const emoji = reaction.emoji.name;
  if (emoji !== REVIEW_APPROVE_EMOJI && emoji !== REVIEW_REJECT_EMOJI) return;

  if (reaction.partial) {
    try {
      await reaction.fetch();
    } catch {
      return;
    }
  }

  const message = reaction.message;
  if (message.partial) {
    try {
      await message.fetch?.();
    } catch {
      return;
    }
  }

  const opsChannelId = process.env.OPS_CHANNEL_ID;
  if (!opsChannelId || message.channelId !== opsChannelId) return;
  if (!message.guild) return;

  const articleId = await articleIdForReviewMessage(message.id, deps);
  if (!articleId) return;

  const article = await getArticle(articleId, deps);
  if (!article || article.status !== "pending_review") return;

  const member = (await message.guild.members?.fetch(user.id).catch(() => null)) ?? null;
  if (!isAllowedReactor(member)) return;

  const approve = emoji === REVIEW_APPROVE_EMOJI;
  const ok = approve ? await publishArticle(articleId, deps) : await archiveArticle(articleId, deps);
  if (!ok) return;

  logEvent("help_review", { decision: approve ? "published" : "archived" });

  try {
    await message.edit({ embeds: [rebuildEmbed(message.embeds[0], footerFor(approve))] });
  } catch {
    // Non-fatal — the publish/archive decision is already recorded.
  }
}
