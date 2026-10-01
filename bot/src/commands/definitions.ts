import { SlashCommandBuilder } from "discord.js";

/**
 * Slash-command definitions used by `registerCommands` (bot/src/index.ts).
 * Moved out of index.ts (plan 05.1-06) so they live in one place ready for
 * `/help` (plan 05.1-07) to append to.
 */
export const COMMAND_DEFINITIONS = [
  new SlashCommandBuilder()
    .setName("raid")
    .setDescription("Show a raid overview from WarcraftLogs")
    .addStringOption((opt) =>
      opt
        .setName("url")
        .setDescription("WarcraftLogs report URL or code")
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName("analyze")
    .setDescription("Analyze a player from WarcraftLogs")
    .addStringOption((opt) =>
      opt
        .setName("url")
        .setDescription(
          "WarcraftLogs URL with #fight=X&source=Y for player analysis",
        )
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName("help")
    .setDescription("Ask a question about using ParseForge")
    .addStringOption((opt) =>
      opt
        .setName("question")
        .setDescription("What do you want to know about ParseForge?")
        .setRequired(true)
        .setMaxLength(500),
    ),
];
