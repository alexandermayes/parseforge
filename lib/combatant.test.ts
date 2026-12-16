import { describe, it, expect } from "vitest";
import {
  consumableStatus,
  missingEnchantSlots,
  pullAuraIds,
  rankedTalents,
  talentDistribution,
  temporaryWeaponEnchant,
  unspentTalents,
  wornItems,
} from "./combatant";
import { getGameData } from "./game-data";
import type { GameVersionId } from "./game-versions";
import type { WCLCombatantInfoEvent } from "./wcl-types";

/** An id from the generated data, so no test carries a hand-typed spell id. */
function consumable(version: GameVersionId, name: string): number {
  const found = [...getGameData(version).consumables].find(([, info]) => info.name === name);
  if (!found) throw new Error(`${name} is not in the ${version} data`);
  return found[0];
}

const item = (id: number, extra: object = {}) => ({ id, quality: 4, icon: "", ...extra });
const EMPTY = item(0);

/** A full raw gear array, where position is slot. */
function gear(overrides: Record<number, object> = {}) {
  return Array.from({ length: 19 }, (_, slot) =>
    overrides[slot] ? item(1000 + slot, overrides[slot]) : item(1000 + slot),
  );
}

const info = (fields: Partial<WCLCombatantInfoEvent>): WCLCombatantInfoEvent => ({
  timestamp: 0,
  type: "combatantinfo",
  sourceID: 1,
  gear: [],
  talents: [],
  ...fields,
});

describe("wornItems", () => {
  it("skips empty slots, shirt and tabard", () => {
    const worn = wornItems([item(1), EMPTY, item(3), item(4), ...gear().slice(4)]);
    expect(worn.map((w) => w.slotName)).not.toContain("Neck");
    expect(worn.some((w) => w.slot === 3 || w.slot === 18)).toBe(false);
  });

  it("trusts an item's own slot over its position, so a filtered list still lines up", () => {
    const [main] = wornItems([item(1, { slot: 15 })]);
    expect(main.slotName).toBe("Main Hand");
  });
});

describe("pullAuraIds", () => {
  it("reads both shapes Warcraft Logs sends", () => {
    expect([...pullAuraIds(info({ auras: [17626] }))]).toEqual([17626]);
    expect([...pullAuraIds(info({ auras: [{ ability: 17626 }] }))]).toEqual([17626]);
    expect(pullAuraIds(undefined).size).toBe(0);
  });
});

describe("consumableStatus", () => {
  const NO_GEAR = undefined;

  it("counts one elixir as flasked in Forever, which has no battle / guardian split", () => {
    const buffs = new Set([consumable("forever", "Elixir of Greater Agility")]);
    expect(consumableStatus("forever", buffs, NO_GEAR).flask).toBe(true);
    expect(consumableStatus("forever", new Set(), NO_GEAR).flask).toBe(false);
  });

  it("wants one of each elixir in TBC", () => {
    const { battle_elixir, guardian_elixir } = getGameData("tbc").consumableIds;
    const [battle] = battle_elixir;
    const [guardian] = guardian_elixir;
    expect(consumableStatus("tbc", new Set([battle]), NO_GEAR).flask).toBe(false);
    expect(consumableStatus("tbc", new Set([battle, guardian]), NO_GEAR).flask).toBe(true);
  });

  it("finds an oil, stone or poison on either weapon", () => {
    expect(consumableStatus("forever", new Set(), gear({ 15: { temporaryEnchant: 7 } })).weaponEnhancement).toBe(true);
    expect(consumableStatus("forever", new Set(), gear({ 16: { temporaryEnchant: 7 } })).weaponEnhancement).toBe(true);
    expect(consumableStatus("forever", new Set(), gear()).weaponEnhancement).toBe(false);
    expect(temporaryWeaponEnchant(gear({ 4: { temporaryEnchant: 7 } }))).toBeUndefined();
  });

  it("has nothing to say about weapon buffs in Mists, which has none", () => {
    expect(consumableStatus("mists", new Set(), gear()).weaponEnhancement).toBeNull();
  });
});

describe("missingEnchantSlots", () => {
  it("expects a neck enchant in Forever only", () => {
    expect(missingEnchantSlots("forever", gear())).toContain("Neck");
    expect(missingEnchantSlots("tbc", gear())).not.toContain("Neck");
  });

  it("never flags a slot that is empty or enchanted", () => {
    const worn = gear({ 4: { permanentEnchant: 1 } });
    worn[6] = EMPTY;
    const missing = missingEnchantSlots("forever", worn);
    expect(missing).not.toContain("Chest");
    expect(missing).not.toContain("Legs");
    expect(missing).toContain("Feet");
  });
});

describe("talents", () => {
  const talents = [...getGameData("forever").talents];
  const pick = (tree: number, count: number) =>
    talents.filter(([, t]) => t.tree === tree).slice(0, count);
  const build = [...pick(0, 3), ...pick(2, 2)].map(([id, t]) => ({ id, rank: t.maxRank }));

  it("reads a Forever build talent by talent, with names and points per tree", () => {
    const pull = info({ talentTree: build });
    expect(rankedTalents("forever", pull)).toHaveLength(5);
    const points = (tree: number) =>
      pick(tree, tree === 0 ? 3 : 2).reduce((sum, [, t]) => sum + t.maxRank, 0);
    expect(talentDistribution("forever", pull)).toEqual([points(0), 0, points(2)]);
  });

  it("shows no build at all when one of its talents is unknown", () => {
    const pull = info({ talentTree: [...build, { id: 1, rank: 1 }] });
    expect(rankedTalents("forever", pull)).toEqual([]);
    expect(talentDistribution("forever", pull)).toBeNull();
  });

  it("reads points per tree from the games that only log those", () => {
    const pull = info({ talents: [{ id: 40, icon: "" }, { id: 0, icon: "" }, { id: 21, icon: "" }] });
    expect(talentDistribution("tbc", pull)).toEqual([40, 0, 21]);
    expect(unspentTalents("tbc", pull)).toBeNull();
  });

  it("flags unspent points against the game's own total, but not a levelling character", () => {
    const points = (a: number, b: number, c: number) =>
      info({ talents: [a, b, c].map((id) => ({ id, icon: "" })) });
    expect(unspentTalents("classic", points(31, 18, 0))).toEqual({ expected: 51, actual: 49 });
    expect(unspentTalents("classic", points(31, 20, 0))).toBeNull();
    expect(unspentTalents("classic", points(20, 0, 0))).toBeNull();
  });
});

describe("getGameData", () => {
  it("keeps Forever's enchant names apart from the other games'", () => {
    const shared = [...getGameData("forever").enchantNames].filter(([id, name]) => {
      const other = getGameData("tbc").enchantNames.get(id);
      return other !== undefined && other !== name;
    });
    expect(shared.length).toBeGreaterThan(0);
  });

  it("has no gems for the games without sockets", () => {
    expect(getGameData("forever").gemNames.size).toBe(0);
  });

  it("never sends a Classic raider to buy a TBC oil", () => {
    for (const info of getGameData("classic").consumables.values()) {
      if (info.category === "weapon_enhancement") expect(info.isSuboptimal).toBe(false);
    }
  });
});
