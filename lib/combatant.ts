// ─── Combatant facts ─────────────────────────────────────────────────────
// What a raider brought to the pull, read from the CombatantInfo event and
// buff list Warcraft Logs records. The player page, raid overview and raid
// check all answer from here, so the same raider on the same pull can never be
// "flasked" on one page and "missing a flask" on another.

import { GEAR_SLOTS } from "./constants";
import { getGameData, type TalentInfo } from "./game-data";
import { getGameVersion } from "./game-versions";
import type { ConsumableStatus, WCLCombatantInfoEvent } from "./wcl-types";

const SHIRT_SLOT = 3;
const TABARD_SLOT = 18;
const MAIN_HAND_SLOT = 15;
const OFF_HAND_SLOT = 16;

interface GearPiece {
  id: number;
  /** Absent on raw events, where the array position is the slot. */
  slot?: number;
  itemLevel?: number;
  permanentEnchant?: number | string;
  temporaryEnchant?: number;
}

/**
 * Worn items with their slot, skipping empty slots, shirt and tabard. A
 * filtered gear list no longer lines up with its array positions, so an item's
 * own `slot` always wins.
 */
export function wornItems<T extends GearPiece>(
  gear: ReadonlyArray<T | null | undefined> | undefined,
): Array<{ slot: number; slotName: string; item: T }> {
  const worn: Array<{ slot: number; slotName: string; item: T }> = [];
  for (const [index, item] of (gear ?? []).entries()) {
    if (!item || !item.id) continue;
    const slot = item.slot ?? index;
    if (slot === SHIRT_SLOT || slot === TABARD_SLOT) continue;
    worn.push({ slot, slotName: GEAR_SLOTS[slot] ?? `Slot ${slot}`, item });
  }
  return worn;
}

/** Ids of the buffs a raider had at the pull. Warcraft Logs sends either bare ids or objects. */
export function pullAuraIds(combatantInfo: WCLCombatantInfoEvent | undefined): Set<number> {
  const ids = new Set<number>();
  const auras: unknown = combatantInfo?.auras;
  if (!Array.isArray(auras)) return ids;
  for (const aura of auras) {
    if (typeof aura === "number") ids.add(aura);
    else if (aura && typeof aura === "object" && typeof aura.ability === "number") {
      ids.add(aura.ability);
    }
  }
  return ids;
}

function hasAny(ids: ReadonlySet<number>, wanted: ReadonlySet<number>): boolean {
  for (const id of ids) if (wanted.has(id)) return true;
  return false;
}

/**
 * The enchant ids of the oil, stone, poison or weapon buff on each weapon, main
 * hand first. These are enchants on the item rather than buffs on the player,
 * so the gear list is where they reliably appear.
 */
export function temporaryWeaponEnchants(
  gear: ReadonlyArray<GearPiece | null | undefined> | undefined,
): number[] {
  return wornItems(gear).flatMap(({ slot, item }) =>
    (slot === MAIN_HAND_SLOT || slot === OFF_HAND_SLOT) && item.temporaryEnchant ? [item.temporaryEnchant] : [],
  );
}

/** The first of them, which is enough to know a weapon buff was there. */
export function temporaryWeaponEnchant(
  gear: ReadonlyArray<GearPiece | null | undefined> | undefined,
): number | undefined {
  return temporaryWeaponEnchants(gear)[0];
}

/**
 * Flask, food and weapon buff for one raider on one pull.
 *
 * `flask` means "flasked or the elixir equivalent". In games that split elixirs
 * that takes one battle and one guardian elixir; in Classic and Forever, which
 * have no such split, any elixir counts.
 */
export function consumableStatus(
  version: string,
  buffIds: ReadonlySet<number>,
  gear: ReadonlyArray<GearPiece | null | undefined> | undefined,
): ConsumableStatus {
  const { splitsElixirs, hasWeaponEnhancements } = getGameVersion(version);
  const { consumableIds } = getGameData(version);

  const battle = hasAny(buffIds, consumableIds.battle_elixir);
  const guardian = hasAny(buffIds, consumableIds.guardian_elixir);
  const elixirs = splitsElixirs
    ? battle && guardian
    : battle || guardian || hasAny(buffIds, consumableIds.elixir);

  return {
    flask: hasAny(buffIds, consumableIds.flask) || elixirs,
    food: hasAny(buffIds, consumableIds.food),
    // Null, not false, where the game has none: nothing to miss.
    weaponEnhancement: hasWeaponEnhancements
      ? temporaryWeaponEnchant(gear) !== undefined ||
        hasAny(buffIds, consumableIds.weapon_enhancement)
      : null,
  };
}

/** Slot names that should carry an enchant and do not. */
export function missingEnchantSlots(
  version: string,
  gear: ReadonlyArray<GearPiece | null | undefined> | undefined,
): string[] {
  const { enchantableSlots } = getGameVersion(version);
  return wornItems(gear)
    .filter(({ slot, item }) => enchantableSlots.has(slot) && !item.permanentEnchant)
    .map(({ slotName }) => slotName);
}

// ─── Talents ─────────────────────────────────────────────────────────────

export interface RankedTalent extends TalentInfo {
  id: number;
  rank: number;
}

/**
 * Individual talents and ranks, for games whose logs list them. Returns an
 * empty list unless every entry is a known talent with a rank: half a build
 * would read as a wrong build.
 */
export function rankedTalents(
  version: string,
  combatantInfo: Pick<WCLCombatantInfoEvent, "talentTree"> | undefined,
): RankedTalent[] {
  if (getGameVersion(version).talentFormat !== "ranked") return [];
  const { talents } = getGameData(version);
  const ranked: RankedTalent[] = [];
  for (const entry of combatantInfo?.talentTree ?? []) {
    const info = talents.get(entry.id);
    if (!info || !Number.isInteger(entry.rank) || entry.rank! < 1) return [];
    ranked.push({ ...info, id: entry.id, rank: entry.rank! });
  }
  return ranked;
}

/** Points spent in each of a class's three trees, e.g. [40, 0, 21], or null when the log does not say. */
export function talentDistribution(
  version: string,
  combatantInfo: Pick<WCLCombatantInfoEvent, "talents" | "talentTree"> | undefined,
): number[] | null {
  const { talentFormat } = getGameVersion(version);
  let points: number[] | null = null;
  if (talentFormat === "ranked") {
    points = [0, 0, 0];
    for (const talent of rankedTalents(version, combatantInfo)) points[talent.tree] += talent.rank;
  } else if (talentFormat === "trees" && combatantInfo?.talents?.length === 3) {
    // In these games each "talent" is a tree and its id is the points spent.
    points = combatantInfo.talents.map((tree) => tree.id);
  }
  return points && points.some((p) => p > 0) ? points : null;
}

// Someone this far short is below max level rather than careless.
const MAX_PLAUSIBLE_UNSPENT_POINTS = 10;

/** Set when a raider pulled with two or more talent points unspent. */
export function unspentTalents(
  version: string,
  combatantInfo: WCLCombatantInfoEvent | undefined,
): { expected: number; actual: number } | null {
  const points = talentDistribution(version, combatantInfo);
  if (!points) return null;
  const expected = getGameVersion(version).talentPoints;
  const actual = points.reduce((sum, p) => sum + p, 0);
  const unspent = expected - actual;
  return unspent >= 2 && unspent <= MAX_PLAUSIBLE_UNSPENT_POINTS ? { expected, actual } : null;
}
