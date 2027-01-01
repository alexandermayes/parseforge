/**
 * Which of the game's pictures stands for what, by its name on Wowhead. The
 * pictures load from Wowhead's server, and a boss's icon from Warcraft Logs';
 * none of them is in this repo.
 */

import type { ConsumableNeedKey } from "./cla-types";
import { FOREVER_RAIDS } from "./game-versions";

/** Logs give an icon as a file, "inv_helmet_19.jpg", and `GameSlot` takes its name. */
export function iconName(file: string | undefined): string {
  return (file ?? "").replace(/\.jpg$/, "");
}

export function classIcon(className: string): string {
  return `classicon_${className.toLowerCase()}`;
}

/** One icon for each thing a report talks about, the same on every tab. */
export const ART = {
  damage: "ability_dualwield",
  healing: "spell_holy_flashheal",
  gear: "inv_chest_plate16",
  talents: "inv_misc_book_11",
  buffs: "spell_holy_wordfortitude",
  casts: "ability_rogue_sprint",
  enchants: "inv_enchant_formulasuperior_01",
  gems: "inv_misc_gem_variety_01",
  flask: "inv_alchemy_endlessflask_06",
  food: "inv_misc_food_15",
  weapon: "inv_stone_sharpeningstone_01",
  deaths: "ability_creature_cursed_02",
  kills: "inv_misc_head_dragon_01",
  /** A boss nobody has drawn an icon for. */
  boss: "inv_misc_bone_humanskull_01",
  /** A guild, by the tabard its raiders wear. */
  guild: "inv_shirt_guildtabard_01",
} as const;

const BUFF_ICONS: Record<string, string> = {
  "Mark of the Wild": "spell_nature_regeneration",
  "Power Word: Fortitude": "spell_holy_wordfortitude",
  "Divine Spirit": "spell_holy_divinespirit",
  "Shadow Protection": "spell_shadow_antishadow",
  "Arcane Intellect": "spell_holy_magicalsentry",
  "Blessing of Kings": "spell_magic_magearmor",
  "Blessing of Might": "spell_holy_fistofjustice",
  "Blessing of Wisdom": "spell_holy_sealofwisdom",
  "Blessing of Salvation": "spell_holy_sealofsalvation",
  "Battle Shout": "ability_warrior_battleshout",
  "Commanding Shout": "ability_warrior_rallyingcry",
  "Heroism / Bloodlust": "spell_nature_bloodlust",
};

// An elixir that gives it, for each thing a raider can get from one.
const NEED_ICONS: Record<ConsumableNeedKey, string> = {
  flask: ART.flask,
  elixirs: "inv_potion_32",
  battle: "inv_potion_127",
  guardian: "inv_potion_155",
  strength: "inv_potion_61",
  agility: "inv_potion_94",
  strengthOrAgility: "inv_potion_61",
  attackPower: "inv_potion_92",
  spellPower: "inv_potion_25",
  healing: ART.healing,
  manaRegen: "inv_potion_45",
  crit: "inv_potion_32",
  health: "inv_potion_43",
  armor: "inv_potion_66",
  food: ART.food,
  weapon: ART.weapon,
};

/** The icon for something a raider could have used and didn't. */
export function needIcon(key: ConsumableNeedKey): string {
  return NEED_ICONS[key];
}

/** A raid buff's icon, by the name the engines give it. */
export function buffIcon(name: string): string {
  return BUFF_ICONS[name] ?? ART.buffs;
}

// The empty slots of the character pane, by the slot's number in a log. A cloak
// slot shows the chest, as it does in the game.
const SLOT_ICONS: Record<number, string> = {
  0: "inventoryslot_head",
  1: "inventoryslot_neck",
  2: "inventoryslot_shoulder",
  4: "inventoryslot_chest",
  5: "inventoryslot_waist",
  6: "inventoryslot_legs",
  7: "inventoryslot_feet",
  8: "inventoryslot_wrists",
  9: "inventoryslot_hands",
  10: "inventoryslot_finger",
  11: "inventoryslot_finger",
  12: "inventoryslot_trinket",
  13: "inventoryslot_trinket",
  14: "inventoryslot_chest",
  15: "inventoryslot_mainhand",
  16: "inventoryslot_offhand",
  17: "inventoryslot_ranged",
};

export function emptySlotIcon(slot: number): string {
  return SLOT_ICONS[slot] ?? "inventoryslot_chest";
}

const TREE_ICONS: Record<string, readonly string[]> = {
  Warrior: ["ability_rogue_eviscerate", "ability_warrior_innerrage", "ability_warrior_defensivestance"],
  Paladin: ["spell_holy_holybolt", "spell_holy_devotionaura", "spell_holy_auraoflight"],
  Hunter: ["ability_hunter_beasttaming", "ability_marksmanship", "ability_hunter_swiftstrike"],
  Rogue: ["ability_rogue_eviscerate", "ability_backstab", "ability_stealth"],
  Priest: ["spell_holy_wordfortitude", "spell_holy_holybolt", "spell_shadow_shadowwordpain"],
  Shaman: ["spell_nature_lightning", "spell_nature_lightningshield", "spell_nature_magicimmunity"],
  Mage: ["spell_holy_magicalsentry", "spell_fire_firebolt02", "spell_frost_frostbolt02"],
  Warlock: ["spell_shadow_deathcoil", "spell_shadow_metamorphosis", "spell_shadow_rainoffire"],
  Druid: ["spell_nature_starfall", "ability_racial_bearform", "spell_nature_healingtouch"],
  DeathKnight: [
    "spell_deathknight_bloodpresence",
    "spell_deathknight_frostpresence",
    "spell_deathknight_unholypresence",
  ],
  Monk: ["monk_stance_drunkenox", "monk_stance_wiseserpent", "monk_stance_whitetiger"],
};

/** A talent tree's icon, by its place in the talent pane. */
export function treeIcon(className: string, tree: number): string {
  return TREE_ICONS[className]?.[tree] ?? ART.talents;
}

export type ItemQuality = "poor" | "common" | "uncommon" | "rare" | "epic" | "legendary";
const QUALITIES: readonly ItemQuality[] = ["poor", "common", "uncommon", "rare", "epic", "legendary"];

/** A raider's items say their quality as a number, and ranked players' as a word. */
export function itemQuality(value: number | string | undefined): ItemQuality | undefined {
  return typeof value === "number" ? QUALITIES[value] : QUALITIES.find((q) => q === value);
}

// Warcraft Logs and Wowhead name three fights differently.
const PORTRAIT_NAMES: Record<string, string> = {
  "Opera Hall": "opera",
  "The Illidari Council": "illidari-council",
};

// Warcraft Logs adds a multiple of this to a boss's id for each game that has the
// boss again: The Lurker Below is 624, and 100624 in TBC Classic.
const GAME_ID_STEP = 50_000;

/** The boss's icon on Warcraft Logs, which has one for the bosses of every game we read. */
export function bossIconUrl(encounterID: number): string {
  return `https://assets.rpglogs.com/img/warcraft/bosses/${encounterID % GAME_ID_STEP}-icon.jpg`;
}

// The bosses WoW Forever added. They aren't in the dungeon journal, so don't ask.
const NOT_IN_JOURNAL = new Set(
  FOREVER_RAIDS.flatMap((raid) => raid.bosses.map((boss) => boss.encounterId)).filter((id) => id < GAME_ID_STEP),
);

/** Whether to look for the boss's portrait. A yes can still turn out to have none. */
export function mayHavePortrait(encounterID: number): boolean {
  return !NOT_IN_JOURNAL.has(encounterID);
}

/**
 * The boss's portrait from the dungeon journal. Newer and rarer bosses have
 * none, so whatever shows it has to cope without: see `BossPortrait`.
 */
export function bossPortraitUrl(boss: string): string {
  const slug =
    PORTRAIT_NAMES[boss] ??
    boss
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  return `https://wow.zamimg.com/images/wow/journal/ui-ej-boss-${slug}.png`;
}
