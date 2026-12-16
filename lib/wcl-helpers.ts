import { classifyRole, type PlayerGroup } from "./constants";
import type { RaidRole, WCLPlayerDetails } from "./wcl-types";

const PLAYER_GROUPS: PlayerGroup[] = ["tanks", "healers", "dps"];

/**
 * Flatten playerDetails' tanks / healers / dps groups into one list, keeping
 * the group on each player and listing nobody twice.
 */
export function flattenPlayerDetails(
  raw: { data?: { playerDetails?: Record<string, WCLPlayerDetails[]> } } | undefined
): WCLPlayerDetails[] {
  const groups = raw?.data?.playerDetails ?? {};
  const players = new Map<number, WCLPlayerDetails>();
  for (const group of PLAYER_GROUPS) {
    for (const player of groups[group] ?? []) {
      if (!players.has(player.id)) players.set(player.id, { ...player, group });
    }
  }
  return [...players.values()];
}

/** The parts of a report's `rankings` blob we read. */
export interface WCLReportRankings {
  data?: Array<{
    fightID?: number;
    partition?: number;
    roles?: Record<
      string,
      { characters?: Array<{ name: string; class?: string; rankPercent?: number | null }> }
    >;
  }>;
}

/** Warcraft Logs' own percentile for one player's parse, or null when it is not ranked. */
export function findRankPercent(
  rankings: WCLReportRankings | undefined,
  fightId: number,
  player: { name: string; className: string },
): number | null {
  const fight = rankings?.data?.find((entry) => entry.fightID === fightId);
  for (const role of Object.values(fight?.roles ?? {})) {
    for (const character of role.characters ?? []) {
      if (
        character.name === player.name &&
        (character.class === undefined || character.class === player.className) &&
        typeof character.rankPercent === "number"
      ) {
        return character.rankPercent;
      }
    }
  }
  return null;
}

/** Raid role for a player taken from playerDetails. */
export function playerRole(player: WCLPlayerDetails): RaidRole {
  return classifyRole(player.type, parsePlayerSpec(player), player.group);
}

/**
 * Parse the player spec from WCL playerDetails, handling three formats:
 * - Object with `spec` key: `{ spec: "Guardian", count: 1 }`
 * - Plain string: `"Guardian"`
 * - Fallback: extract from icon string `"Druid-Guardian"` → `"Guardian"`
 */
export function parsePlayerSpec(player: WCLPlayerDetails): string {
  const rawSpec = player.specs?.[0];
  return typeof rawSpec === "object" && rawSpec !== null && "spec" in rawSpec
    ? (rawSpec as unknown as { spec: string }).spec
    : typeof rawSpec === "string"
      ? rawSpec
      : player.icon?.split("-")[1] ?? "";
}
