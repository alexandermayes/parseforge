import type { ChatInputCommandInteraction } from "discord.js";
import { handleAnalyze } from "./analyze.js";
import { checkCommandAllowed } from "../util/limits.js";
import { getStore, type BotStore } from "../util/store.js";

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

  const allowed = await checkCommandAllowed(
    { command: interaction.commandName, userId: interaction.user.id, now },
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
