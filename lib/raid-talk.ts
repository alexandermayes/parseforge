import { ART } from "./game-art";
import { flaskWords, type GameVersionId } from "./game-versions";
import type { RaidPlayerMetrics } from "./wcl-types";

/** One thing a raider came to the pull without. */
export interface PrepGap {
  icon: string;
  label: string;
}

/** What a raider's prep is missing. What the log can't show isn't counted. */
export function prepGaps(
  { consumables, missingEnchants }: Pick<RaidPlayerMetrics, "consumables" | "missingEnchants">,
  gameVersion: GameVersionId,
): PrepGap[] {
  return [
    consumables.flask === false && { icon: ART.flask, label: `No ${flaskWords(gameVersion)}` },
    consumables.food === false && { icon: ART.food, label: "No food" },
    consumables.weaponEnhancement === false && { icon: ART.weapon, label: "No weapon buff" },
    missingEnchants > 0 && {
      icon: ART.enchants,
      label: `${missingEnchants} missing ${missingEnchants === 1 ? "enchant" : "enchants"}`,
    },
  ].filter((gap) => gap !== false);
}

const MAX_SHOWN = 3;
// A flask is the biggest of the buffs a raider brings, and one missing enchant
// is the smallest thing on the list.
const WEIGHT = { flask: 3, food: 2, weapon: 2, enchant: 1 };
// Below this it is one enchant or two, which can wait for the table.
const WORTH_A_WORD = 3;

function weight({ consumables, missingEnchants }: RaidPlayerMetrics): number {
  return (
    (consumables.flask === false ? WEIGHT.flask : 0) +
    (consumables.food === false ? WEIGHT.food : 0) +
    (consumables.weaponEnhancement === false ? WEIGHT.weapon : 0) +
    missingEnchants * WEIGHT.enchant
  );
}

/**
 * The raiders who came least prepared, worst first, three at most. Only prep
 * counts: a raider can fix it before the next pull, and the log shows it plainly.
 * A low number or a death can have causes the log doesn't show.
 */
export function raidersToTalkTo(players: readonly RaidPlayerMetrics[]): RaidPlayerMetrics[] {
  return players
    .map((player) => ({ player, weight: weight(player) }))
    .filter(({ weight }) => weight >= WORTH_A_WORD)
    .sort((a, b) => b.weight - a.weight || a.player.name.localeCompare(b.player.name))
    .slice(0, MAX_SHOWN)
    .map(({ player }) => player);
}
