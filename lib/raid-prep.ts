import { consumableStatus, pullAuraIds } from "./combatant";
import type { GameVersionId } from "./game-versions";
import type { ConsumableStatus, RaidRole, WCLCombatantInfoEvent, WCLPlayerDetails } from "./wcl-types";
import { parsePlayerSpec, playerRole } from "./wcl-helpers";

export type PrepBuff = keyof ConsumableStatus;

export interface RaidPrepRaider {
  sourceId: number;
  name: string;
  className: string;
  spec: string;
  role: RaidRole;
  /** The pulls the log has their buffs for. One they sat out isn't among them. */
  pulls: number;
  /** How many of those they started without each buff. Null where the game has no such buff. */
  missed: Record<PrepBuff, number | null>;
  /** All of the above added up. */
  totalMissed: number;
}

export interface RaidPrepResult {
  gameVersion: GameVersionId;
  /** Boss pulls counted, wipes included. */
  pulls: number;
  raiders: RaidPrepRaider[];
  /** Raiders who were in a pull, but whose buffs the log never recorded. */
  unrecorded: string[];
}

export interface RaidPrepInput {
  gameVersion: GameVersionId;
  playerDetails: WCLPlayerDetails[];
  /** The boss pulls to count. Events from any other fight are ignored. */
  fightIds: readonly number[];
  combatantInfoEvents: readonly WCLCombatantInfoEvent[];
}

const PREP_BUFFS: readonly PrepBuff[] = ["flask", "food", "weaponEnhancement"];

/**
 * How many pulls each raider started without a flask, food or a weapon buff.
 * Each pull is judged by `consumableStatus`, as in the raid tab's roster, so the
 * count is what someone would get by opening every pull and tallying it.
 */
export function buildRaidPrep({
  gameVersion,
  playerDetails,
  fightIds,
  combatantInfoEvents,
}: RaidPrepInput): RaidPrepResult {
  const counted = new Set(fightIds);
  // One event for a raider on a pull, however often the log or a page repeats it.
  const byRaider = new Map<number, Map<number, WCLCombatantInfoEvent>>();
  for (const event of combatantInfoEvents) {
    if (event.fight === undefined || !counted.has(event.fight)) continue;
    const pulls = byRaider.get(event.sourceID) ?? new Map<number, WCLCombatantInfoEvent>();
    byRaider.set(event.sourceID, pulls.set(event.fight, event));
  }

  const raiders: RaidPrepRaider[] = [];
  const unrecorded: string[] = [];
  for (const player of playerDetails) {
    const events = [...(byRaider.get(player.id)?.values() ?? [])];
    if (events.length === 0) {
      unrecorded.push(player.name);
      continue;
    }

    const statuses = events.map((event) => consumableStatus(gameVersion, pullAuraIds(event), event.gear));
    const missed = Object.fromEntries(
      PREP_BUFFS.map((buff) => [
        buff,
        statuses[0][buff] === null ? null : statuses.filter((status) => status[buff] === false).length,
      ]),
    ) as RaidPrepRaider["missed"];

    raiders.push({
      sourceId: player.id,
      name: player.name,
      className: player.type,
      spec: parsePlayerSpec(player),
      role: playerRole(player),
      pulls: events.length,
      missed,
      totalMissed: PREP_BUFFS.reduce((sum, buff) => sum + (missed[buff] ?? 0), 0),
    });
  }

  return { gameVersion, pulls: counted.size, raiders, unrecorded };
}
