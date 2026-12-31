import { ChatInputCommandInteraction } from "discord.js";
import { parseWCLUrl } from "../util/parse-url.js";
import { fetchReportMeta, fetchRaidOverview, describeApiError } from "../api.js";
import { buildRaidEmbed } from "../embeds/raid-embed.js";
import { callerOf } from "../util/caller.js";
import { logEvent } from "../util/log.js";
import { describeFightPick, pickDefaultFight } from "./pick-fight.js";

export async function handleRaid(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply();

  const caller = callerOf(interaction);
  const url = interaction.options.getString("url", true);
  const parsed = parseWCLUrl(url);

  if (!parsed) {
    logEvent("command_run", { command: "raid", outcome: "invalid_url" });
    await interaction.editReply(
      "Invalid WarcraftLogs URL. Paste a link like `https://forever.warcraftlogs.com/reports/ABC123#fight=5`",
    );
    return;
  }

  // Declared outside the try so the catch can still name the fight the bot chose.
  let pickNote: string | undefined;
  let fightPick: "explicit" | "last_kill" | "last_pull" = "explicit";

  try {
    let fightId = parsed.fightId;

    if (fightId === undefined) {
      const meta = await fetchReportMeta(parsed.code, caller);
      const pick = pickDefaultFight(meta.fights);
      if (pick === null) {
        logEvent("command_run", { command: "raid", outcome: "no_fights" });
        await interaction.editReply("No boss encounters found in this report.");
        return;
      }
      fightId = pick.fight.id;
      pickNote = describeFightPick(pick);
      fightPick = pick.reason;
    }

    const result = await fetchRaidOverview(parsed.code, fightId, caller);
    const reply = buildRaidEmbed(result, parsed.code, fightId);
    await interaction.editReply(
      pickNote === undefined ? reply : { ...reply, content: pickNote },
    );
    logEvent("command_run", { command: "raid", outcome: "ok", fight_pick: fightPick });
  } catch (err) {
    logEvent("command_run", { command: "raid", outcome: "api_error", fight_pick: fightPick });
    const message = describeApiError(err);
    await interaction.editReply(pickNote === undefined ? message : `${pickNote}\n${message}`);
  }
}
