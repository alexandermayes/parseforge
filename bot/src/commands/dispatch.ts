import type { ChatInputCommandInteraction } from "discord.js";
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { handleAnalyze } from "./analyze.js";
import { handleRaid } from "./raid.js";
import { handleHelp, type HelpInteraction } from "../help.js";
import { callerOf } from "../util/caller.js";
import { checkCommandAllowed } from "../util/limits.js";
import { getStore, type BotStore } from "../util/store.js";
import { parseWCLUrl } from "../util/parse-url.js";
import { logEvent } from "../util/log.js";

export interface HandleChatInputDeps {
  store?: BotStore | null;
  now?: () => Date;
}

/**
 * Routes a chat-input command behind the D-16 spend guard:
 * `checkCommandAllowed` runs first — an ephemeral reply with its own
 * message when refused, no handler ever invoked and no API call ever made
 * — then dispatches by command name. Unknown commands and handler failures
 * keep the gateway's existing safe fallbacks.
 */
export async function handleChatInput(
  interaction: ChatInputCommandInteraction,
  deps: HandleChatInputDeps = {},
): Promise<void> {
  const store = deps.store !== undefined ? deps.store : getStore();
  const now = deps.now ? deps.now() : new Date();

  const { id: userId, supporter } = callerOf(interaction);
  const allowed = await checkCommandAllowed(
    { command: interaction.commandName, userId, supporter, now },
    { store },
  );

  if (!allowed.ok) {
    await interaction
      .reply({ content: allowed.message, ephemeral: true })
      .catch(() => {});
    return;
  }

  try {
    switch (interaction.commandName) {
      case "analyze":
        await handleAnalyze(interaction);
        break;
      case "raid":
        await handleRaid(interaction);
        break;
      case "help":
        await handleHelp(interaction as unknown as HelpInteraction, { store });
        break;
      default:
        if (interaction.replied || interaction.deferred) {
          await interaction.editReply("Unknown command.");
        } else {
          await interaction.reply({ content: "Unknown command.", ephemeral: true });
        }
    }
  } catch (err) {
    console.error(`Command "${interaction.commandName}" failed:`, err);
    const msg = "Something went wrong handling that command.";
    if (interaction.replied || interaction.deferred) {
      await interaction.editReply(msg).catch(() => {});
    } else {
      await interaction.reply({ content: msg, ephemeral: true }).catch(() => {});
    }
  }
}

// ─── Passive fight-link replies (D-01/D-13) ────────────────────────────
// Extracted from index.ts (plan 05.1-06) so it's unit-testable. Behavior is
// unchanged from the pre-05.1-10 gateway: only a fight-specific link gets a
// reply (a bare report link is ignored), a 30-second per-channel in-memory
// cooldown throttles a flurry of pasted links, and the reply never pings
// the original author (`allowedMentions: { repliedUser: false }`).

// The trailing `(?:[#?][^\s]*)?` captures an optional fragment/query suffix
// (`#fight=5&source=12`) so parseWCLUrl can read fightId/sourceId out of the
// matched substring — without it, `match[0]` would stop at the report code
// and every pasted link would look fight-less (Rule 1 bug fix: the original
// gateway's regex never captured the suffix it needed).
//
// Only the Warcraft Logs sites for games ParseForge reads. `www` hosts retail
// reports, which it does not.
const WCL_URL_REGEX =
  /https?:\/\/(?:(?:forever|classic|fresh|vanilla|sod)\.)?warcraftlogs\.com\/reports\/[a-zA-Z0-9]+(?:[#?][^\s]*)?/;
const CHANNEL_COOLDOWN_MS = 30_000;

/** Structural subset of discord.js's `Message` — lets tests pass a plain fake. */
export interface LinkMessageLike {
  author: { bot: boolean };
  content: string;
  channelId: string;
  reply(opts: {
    components: unknown[];
    allowedMentions: { repliedUser: boolean };
  }): Promise<unknown>;
}

export interface HandleLinkMessageDeps {
  cooldowns: Map<string, number>;
  now?: () => number;
}

/**
 * Replies with an "Analyze on ParseForge" link button when `message` pastes
 * a fight-specific WarcraftLogs URL. Never throws — a failed Discord reply
 * is caught and logged, not rethrown (matches every other event handler in
 * index.ts's crash-hardening contract on Node 20).
 */
export async function handleLinkMessage(
  message: LinkMessageLike,
  commandsEnabled: boolean,
  deps: HandleLinkMessageDeps,
): Promise<void> {
  if (!commandsEnabled) return; // D-05: link replies stay off until cutover
  if (message.author.bot) return;

  const match = message.content.match(WCL_URL_REGEX);
  if (!match) return;

  const parsed = parseWCLUrl(match[0]);
  if (!parsed) return;

  // Only auto-reply to links that point at a specific fight — a bare report
  // link pasted in chat shouldn't trigger the bot.
  if (parsed.fightId === undefined) return;

  const now = deps.now ? deps.now() : Date.now();
  const last = deps.cooldowns.get(message.channelId);
  if (last !== undefined && now - last < CHANNEL_COOLDOWN_MS) {
    logEvent("link_reply", { outcome: "cooldown" });
    return;
  }
  deps.cooldowns.set(message.channelId, now);

  const pfUrl = new URL(`https://parseforge.gg/analyze/${parsed.code}`);
  pfUrl.searchParams.set("fight", String(parsed.fightId));
  if (parsed.sourceId !== undefined) pfUrl.searchParams.set("source", String(parsed.sourceId));

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setLabel("Analyze on ParseForge")
      .setStyle(ButtonStyle.Link)
      .setURL(pfUrl.toString()),
  );

  try {
    await message.reply({
      components: [row],
      allowedMentions: { repliedUser: false },
    });
    logEvent("link_reply", { outcome: "sent" });
  } catch (err) {
    console.warn(`Failed to reply in channel ${message.channelId}:`, err);
    logEvent("link_reply", { outcome: "failed" });
  }
}
