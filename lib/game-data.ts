// ─── Game data by version ────────────────────────────────────────────────
// Names and categories for the ids found in a log, scoped to the game the log
// came from. The scoping matters: WoW Forever reuses Classic ids for different
// things (enchant 2543 is "+10 Haste Rating" in TBC and "+1% attack speed" in
// Forever), so one flat id map would confidently print the wrong name.

import { CONSUMABLE_DB, ENCHANT_NAME_DB, GEM_NAME_DB, GEM_STAT_DB } from "./cla-constants";
import type { ConsumableCategory, ConsumableInfo, GemInfo } from "./cla-constants";
import { getGameVersion, type GameVersionId } from "./game-versions";
import {
  CONSUMABLE_FOREVER,
  ENCHANT_NAME_FOREVER,
  TALENT_FOREVER,
  TEMPORARY_ENCHANT_FOREVER,
} from "./generated/game-data.forever";

export interface TalentInfo {
  name: string;
  /** 0-based talent tree, in CLASS_TALENT_TREES order. */
  tree: number;
  maxRank: number;
}

export interface GameData {
  enchantNames: ReadonlyMap<number, string>;
  /** Oils, stones, poisons and weapon buffs, by the enchant id on the weapon. */
  temporaryEnchantNames: ReadonlyMap<number, string>;
  gemNames: ReadonlyMap<number, string>;
  gemStats: ReadonlyMap<number, GemInfo>;
  consumables: ReadonlyMap<number, ConsumableInfo>;
  consumableIds: Readonly<Record<ConsumableCategory, ReadonlySet<number>>>;
  /** Talents by the id in a combatant's talent list; empty where logs record only points per tree. */
  talents: ReadonlyMap<number, TalentInfo>;
}

const CONSUMABLE_CATEGORIES: ConsumableCategory[] = [
  "flask",
  "elixir",
  "battle_elixir",
  "guardian_elixir",
  "food",
  "weapon_enhancement",
  "scroll",
  "potion",
  "other",
];

function idsByCategory(
  consumables: ReadonlyMap<number, ConsumableInfo>,
): Record<ConsumableCategory, Set<number>> {
  const ids = Object.fromEntries(
    CONSUMABLE_CATEGORIES.map((category) => [category, new Set<number>()]),
  ) as Record<ConsumableCategory, Set<number>>;
  for (const [id, info] of consumables) ids[info.category].add(id);
  return ids;
}

function buildForeverData(): GameData {
  const consumables = new Map<number, ConsumableInfo>();
  for (const [id, info] of CONSUMABLE_FOREVER) {
    // No "use a better one" advice yet: the game is weeks old and which elixir
    // is best is not something the client data can say.
    consumables.set(id, { ...info, isSuboptimal: false });
  }
  return {
    enchantNames: ENCHANT_NAME_FOREVER,
    temporaryEnchantNames: TEMPORARY_ENCHANT_FOREVER,
    gemNames: new Map(),
    gemStats: new Map(),
    consumables,
    consumableIds: idsByCategory(consumables),
    talents: TALENT_FOREVER,
  };
}

function buildProgressionData(version: GameVersionId): GameData {
  let consumables: ReadonlyMap<number, ConsumableInfo> = CONSUMABLE_DB;
  if (version === "classic") {
    // Every curated upgrade for an oil or stone is a TBC item ("use Superior
    // Wizard Oil"), which a Classic raider cannot buy.
    consumables = new Map(
      [...CONSUMABLE_DB].map(([id, info]) => [
        id,
        info.category === "weapon_enhancement"
          ? { name: info.name, category: info.category, isSuboptimal: false }
          : info,
      ]),
    );
  }
  return {
    enchantNames: ENCHANT_NAME_DB,
    temporaryEnchantNames: new Map(),
    gemNames: GEM_NAME_DB,
    gemStats: GEM_STAT_DB,
    consumables,
    consumableIds: idsByCategory(consumables),
    talents: new Map(),
  };
}

const cache = new Map<GameVersionId, GameData>();

export function getGameData(version: string): GameData {
  const { id } = getGameVersion(version);
  let data = cache.get(id);
  if (!data) {
    data = id === "forever" ? buildForeverData() : buildProgressionData(id);
    cache.set(id, data);
  }
  return data;
}
