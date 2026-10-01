import { ChatInputCommandInteraction } from "discord.js";
import { parseWCLUrl } from "../util/parse-url.js";
import { fetchReportMeta, fetchRaidOverview, describeApiError } from "../api.js";
import { buildRaidEmbed } from "../embeds/raid-embed.js";
import { logEvent } from "../util/log.js";

export async function handleRaid(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  await interaction.deferReply();

  const callerId = interaction.user.id;
  const url = interaction.options.getString("url", true);
  const parsed = parseWCLUrl(url);

  if (!parsed) {
    logEvent("command_run", { command: "raid", outcome: "invalid_url" });
    await interaction.editReply(
      "Invalid WarcraftLogs URL. Paste a link like `https://classic.warcraftlogs.com/reports/ABC123#fight=5`",
    );
    return;
  }

  try {
    let fightId = parsed.fightId;

    if (fightId === undefined) {
      const meta = await fetchReportMeta(parsed.code, callerId);
      if (meta.fights.length === 0) {
        logEvent("command_run", { command: "raid", outcome: "no_fights" });
        await interaction.editReply("No boss encounters found in this report.");
        return;
      }
      fightId = meta.fights[0].id;
    }

    const result = await fetchRaidOverview(parsed.code, fightId, callerId);
    const reply = buildRaidEmbed(result, parsed.code, fightId);
    await interaction.editReply(reply);
    logEvent("command_run", { command: "raid", outcome: "ok" });
  } catch (err) {
    logEvent("command_run", { command: "raid", outcome: "api_error" });
    await interaction.editReply(describeApiError(err));
  }
}
