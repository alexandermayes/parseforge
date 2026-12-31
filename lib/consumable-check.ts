// ─── Consumable tracker ──────────────────────────────────────────────────
// What each raider got out of consumables, sorted by what it does for them
// rather than by item. Five elixirs give the same 2% crit and only one of them
// counts, so the question is "did they have crit", not "did they have Mongoose".
//
// Only WoW Forever's data says what an item gives. The other games are checked
// by kind: a flask, the elixirs that replace one, food and a weapon buff.
//
// What stacks in WoW Forever: a flask stacks with everything. Of two elixirs
// that give the same thing, the stronger one counts. How scrolls and jujus mix
// with elixirs isn't settled, so nothing here says one of those was wasted.
//
// Server only: the game data is too big to send to a browser. What the page
// does with the answer is in consumable-state.ts.

import type { ConsumableCategory, ConsumableEffect, ConsumableInfo } from "./cla-constants";
import type { CLAConsumableCheck, CLAFightMeta, CLAUsedConsumable, ConsumableNeedKey } from "./cla-types";
import { temporaryWeaponEnchants } from "./combatant";
import { ART, iconName } from "./game-art";
import { getGameData } from "./game-data";
import { getGameVersion, type GameVersionId } from "./game-versions";
import type { RaidRole, WCLBuffEntry, WCLCombatantInfoEvent } from "./wcl-types";

export interface ConsumableCheckRaider {
  className: string;
  spec: string;
  role: RaidRole;
  /** The pulls they were in. */
  pulls: {
    fight: CLAFightMeta;
    buffs: WCLBuffEntry[];
    gear: WCLCombatantInfoEvent["gear"] | undefined;
  }[];
}

type Effects = NonNullable<ConsumableInfo["effects"]>;

interface Need {
  key: ConsumableNeedKey;
  label: string;
  expected: boolean;
  categories: readonly ConsumableCategory[];
  /** Any one of these will do. Left out where the kind of item is all that counts. */
  effects?: readonly ConsumableEffect[];
}

// ─── What each spec wants ───────────────────────────────────────────────

const ELIXIRS: readonly ConsumableCategory[] = ["elixir", "battle_elixir", "guardian_elixir"];
// Food and flasks have a row of their own, and a potion is up for seconds.
const STAT_SOURCES: readonly ConsumableCategory[] = [...ELIXIRS, "scroll", "other"];

function stat(key: ConsumableNeedKey, label: string, effects: readonly ConsumableEffect[]): Need {
  return { key, label, expected: false, categories: STAT_SOURCES, effects };
}

const CRIT = stat("crit", "Crit", ["crit"]);
const ATTACK_POWER = stat("attackPower", "Attack power", ["attackPower"]);
const STRENGTH = stat("strength", "Strength", ["strength"]);
const AGILITY = stat("agility", "Agility", ["agility"]);

/** The schools a class deals damage in, so a Frost Mage's fire elixir doesn't count. */
function schools(className: string, spec: string): ConsumableEffect[] {
  if (className === "Mage" && spec === "Fire") return ["fireDamage"];
  if (className === "Mage" && spec === "Frost") return ["frostDamage"];
  const byClass: Record<string, ConsumableEffect[]> = {
    Mage: ["arcaneDamage", "fireDamage", "frostDamage"],
    Warlock: ["shadowDamage", "fireDamage"],
    Priest: ["shadowDamage", "holyDamage"],
    Shaman: ["natureDamage", "fireDamage"],
    Druid: ["natureDamage", "arcaneDamage"],
    Paladin: ["holyDamage"],
  };
  return byClass[className] ?? [];
}

function spellPower(className: string, spec: string): Need {
  return stat("spellPower", "Spell power", ["spellPower", "damagePercent", ...schools(className, spec)]);
}

function statNeeds({ role, className, spec }: ConsumableCheckRaider): Need[] {
  switch (role) {
    case "Tank":
      return [stat("health", "Health", ["health", "stamina"]), stat("armor", "Armor", ["armor"])];
    case "Healer": {
      // Only these two regenerate enough from spirit for it to stand in.
      const spirit: ConsumableEffect[] = className === "Priest" || className === "Druid" ? ["spirit"] : [];
      return [
        stat("healing", "Healing", ["healing", "healingPercent"]),
        stat("manaRegen", "Mana regen", ["manaRegen", "manaRegenPercent", ...spirit]),
        CRIT,
      ];
    }
    case "Caster":
      return [spellPower(className, spec), CRIT];
    case "Physical":
      if (className === "Hunter") return [AGILITY, CRIT];
      if (className === "Rogue") return [AGILITY, ATTACK_POWER, CRIT];
      if (className === "Shaman" || className === "Druid") {
        return [stat("strengthOrAgility", "Strength or agility", ["strength", "agility"]), ATTACK_POWER, CRIT];
      }
      // Seals and judgements hit with spell power: most top Retribution Paladins enchant for it.
      if (className === "Paladin") return [STRENGTH, ATTACK_POWER, spellPower(className, spec), CRIT];
      return [STRENGTH, ATTACK_POWER, CRIT];
  }
}

function needsOf(gameVersion: GameVersionId, raider: ConsumableCheckRaider): Need[] {
  const { splitsElixirs, hasWeaponEnhancements } = getGameVersion(gameVersion);
  const kind = (
    key: ConsumableNeedKey,
    label: string,
    categories: readonly ConsumableCategory[],
    expected = true,
  ): Need => ({ key, label, expected, categories });

  const bottles = splitsElixirs
    ? // A flask counts as one of each here.
      [
        kind("battle", "Battle elixir or flask", ["battle_elixir", "flask"]),
        kind("guardian", "Guardian elixir or flask", ["guardian_elixir", "flask"]),
      ]
    : [
        kind("flask", "Flask", ["flask"]),
        ...(gameVersion === "forever" ? statNeeds(raider) : [kind("elixirs", "Elixirs", ELIXIRS, false)]),
      ];
  return [
    ...bottles,
    kind("food", "Food", ["food"]),
    ...(hasWeaponEnhancements ? [kind("weapon", "Weapon buff", ["weapon_enhancement"])] : []),
  ];
}

function covers({ categories, effects: wanted }: Need, category: ConsumableCategory, effects: Effects): boolean {
  return categories.includes(category) && (!wanted || wanted.some((effect) => effects[effect]));
}

/** Whether somebody of this role would drink it: not a Mage and Elixir of the Mongoose, though it has crit. */
function suits(role: RaidRole, effects: Effects): boolean {
  const physical = effects.strength || effects.agility;
  const mental = effects.intellect || effects.spirit;
  if (!physical && !mental) return true;
  return !!(role === "Caster" || role === "Healer" ? mental : physical);
}

// ─── In words ───────────────────────────────────────────────────────────

const IN_WORDS: Record<ConsumableEffect, (n: number) => string> = {
  strength: (n) => `${n} strength`,
  agility: (n) => `${n} agility`,
  stamina: (n) => `${n} stamina`,
  intellect: (n) => `${n} intellect`,
  spirit: (n) => `${n} spirit`,
  holyDamage: (n) => `${n} holy damage`,
  fireDamage: (n) => `${n} fire damage`,
  natureDamage: (n) => `${n} nature damage`,
  frostDamage: (n) => `${n} frost damage`,
  shadowDamage: (n) => `${n} shadow damage`,
  arcaneDamage: (n) => `${n} arcane damage`,
  spellPower: (n) => `${n} spell power`,
  resistance: (n) => `${n} resistance`,
  health: (n) => `${n} health`,
  mana: (n) => `${n} mana`,
  armor: (n) => `${n} armor`,
  attackPower: (n) => `${n} attack power`,
  healing: (n) => `${n} healing`,
  manaRegen: (n) => `${n} mana per 5 sec`,
  healthRegen: (n) => `${n} health per 5 sec`,
  absorb: (n) => `absorbs ${n} damage`,
  expertise: (n) => `${n} expertise`,
  crit: (n) => `${n}% crit`,
  hit: (n) => `${n}% hit`,
  haste: (n) => `${n}% haste`,
  damagePercent: (n) => `${n}% damage`,
  healingPercent: (n) => `${n}% healing`,
  manaRegenPercent: (n) => `${n}% mana regen`,
};

const entries = (effects: Effects) => Object.entries(effects) as [ConsumableEffect, number][];

// These add 2% of something in the current raids only. The game data has the
// percentage and what it goes to, but not that the two belong together.
const IN_RAID: Record<number, string> = {
  1293740: "2% hit",
  1293741: "2% crit",
  1293742: "2% expertise",
  1293743: "2% haste",
};

/** "25 agility, 2% crit" */
function inWords({ spellId, category, effects }: Pick<Active, "spellId" | "category" | "effects">): string {
  const given = entries(effects);
  // How much the newer food gives is up to the dish, which a log doesn't name. The game data says 1.
  const isAmountKnown = category !== "food" || given.every(([, amount]) => amount !== 1);
  const words = given.map(([effect, amount]) =>
    isAmountKnown ? IN_WORDS[effect](amount) : IN_WORDS[effect](1).replace(/^1%? /, ""),
  );
  if (IN_RAID[spellId]) words.push(`${IN_RAID[spellId]} in Hyjal and Barrow Deeps`);
  return words.join(", ");
}

// Where the log has no icon for it.
const CATEGORY_ICON: Partial<Record<ConsumableCategory, string>> = {
  food: ART.food,
  weapon_enhancement: ART.weapon,
};

// ─── The check ──────────────────────────────────────────────────────────

interface Active {
  name: string;
  spellId: number;
  icon: string;
  category: ConsumableCategory;
  effects: Effects;
  /** Percent of the pull. */
  uptime: number;
}

function activeOn(gameVersion: GameVersionId, { fight, buffs, gear }: ConsumableCheckRaider["pulls"][number]): Active[] {
  const { hasWeaponEnhancements } = getGameVersion(gameVersion);
  const { consumables, temporaryEnchantNames } = getGameData(gameVersion);
  const active = buffs.flatMap((buff): Active[] => {
    const info = consumables.get(buff.guid);
    if (!info || buff.totalUptime <= 0) return [];
    if (info.category === "weapon_enhancement" && !hasWeaponEnhancements) return [];
    return [
      {
        name: info.name,
        spellId: buff.guid,
        icon: iconName(buff.abilityIcon) || CATEGORY_ICON[info.category] || ART.flask,
        category: info.category,
        effects: info.effects ?? {},
        uptime: fight.duration > 0 ? (buff.totalUptime / fight.duration) * 100 : 0,
      },
    ];
  });
  if (!hasWeaponEnhancements) return active;

  const onWeapons = temporaryWeaponEnchants(gear).map((id) => temporaryEnchantNames.get(id) ?? "Oil, stone or poison");
  return [
    ...active,
    ...[...new Set(onWeapons)].map((name) => ({
      name,
      spellId: 0,
      icon: ART.weapon,
      category: "weapon_enhancement" as const,
      effects: {},
      uptime: 100,
    })),
  ];
}

/** The elixir that made this one pointless on this pull, if one did. */
function outdoneBy(elixir: Active, active: Active[]): Active | undefined {
  const gives = entries(elixir.effects);
  if (elixir.category !== "elixir" || gives.length === 0) return undefined;
  // One drunk after the other ran out isn't a waste, so they have to have overlapped.
  const rivals = active.filter((r) => r !== elixir && r.category === "elixir" && r.uptime + elixir.uptime > 100);
  // Of two that give the same amount, the one that gives more besides is the one to keep.
  const keeps = (r: Active) =>
    entries(r.effects).length - gives.length || elixir.spellId - r.spellId;
  const beats = (r: Active, effect: ConsumableEffect, amount: number) => {
    const theirs = r.effects[effect] ?? 0;
    return theirs > amount || (theirs === amount && keeps(r) > 0);
  };
  const beaten = gives.map(([effect, amount]) => rivals.find((r) => beats(r, effect, amount)));
  return beaten.every(Boolean) ? beaten[0] : undefined;
}

/** One check per raider, in the order they came in. */
export function buildConsumableChecks(
  gameVersion: GameVersionId,
  raiders: ConsumableCheckRaider[],
): CLAConsumableCheck[] {
  const checked = raiders.map((raider) => {
    const needs = needsOf(gameVersion, raider);
    const used = new Map<string, { item: Active; fightIds: number[]; outdone: Set<string | null> }>();
    for (const pull of raider.pulls) {
      const active = activeOn(gameVersion, pull);
      for (const item of active) {
        const key = `${item.spellId}:${item.name}`;
        const entry = used.get(key) ?? { item, fightIds: [], outdone: new Set<string | null>() };
        used.set(key, entry);
        entry.fightIds.push(pull.fight.id);
        entry.outdone.add(outdoneBy(item, active)?.name ?? null);
      }
    }
    return { raider, needs, used };
  });

  // Every item in the raid with how many raiders used it.
  const popularity = new Map<string, { item: Active; raiders: number }>();
  for (const { used } of checked) {
    for (const [key, { item }] of used) {
      popularity.set(key, { item, raiders: (popularity.get(key)?.raiders ?? 0) + 1 });
    }
  }
  const byPopularity = [...popularity.values()].sort(
    (a, b) => b.raiders - a.raiders || a.item.name.localeCompare(b.item.name),
  );

  /** The item to name for something they left out: whatever does the most for their spec, then the most used. */
  const exampleFor = (need: Need, needs: Need[], role: RaidRole): string | null => {
    if (!need.effects) return null;
    const coversOf = ({ item }: (typeof byPopularity)[number]) =>
      needs.filter((n) => covers(n, item.category, item.effects)).length;
    const [best] = byPopularity
      .filter(({ item }) => covers(need, item.category, item.effects) && suits(role, item.effects))
      .sort((a, b) => coversOf(b) - coversOf(a));
    return best?.item.name ?? null;
  };

  return checked.map(({ raider, needs, used }) => ({
    needs: needs.map((need) => ({
      key: need.key,
      label: need.label,
      expected: need.expected,
      example: exampleFor(need, needs, raider.role),
    })),
    used: [...used.values()]
      .map(
        ({ item, fightIds, outdone }): CLAUsedConsumable => ({
          name: item.name,
          spellId: item.spellId,
          icon: item.icon,
          category: item.category,
          gives: inWords(item),
          covers: needs.filter((need) => covers(need, item.category, item.effects)).map((need) => need.key),
          fightIds,
          outdoneBy: outdone.size === 1 ? [...outdone][0] : null,
        }),
      )
      .sort((a, b) => b.fightIds.length - a.fightIds.length || a.name.localeCompare(b.name)),
  }));
}
