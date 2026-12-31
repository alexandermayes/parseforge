import { describe, expect, it } from "vitest";
import type { CLAConsumableCheck } from "./cla-types";
import { buildConsumableChecks, type ConsumableCheckRaider } from "./consumable-check";
import { consumableState } from "./consumable-state";
import { getGameData } from "./game-data";
import type { GameVersionId } from "./game-versions";
import type { WCLBuffEntry, WCLCombatantInfoEvent } from "./wcl-types";

// Synthetic pulls, but every id, name and amount is the generated game data's.

const MINUTE = 60_000;
const FIGHTS = [1, 2, 3].map((id) => ({ id, name: `Boss ${id}`, duration: MINUTE }));

/** A buff by its item's name, up for a share of the pull. */
function buff(game: GameVersionId, name: string, share = 1): WCLBuffEntry {
  const id = [...getGameData(game).consumables].find(([, info]) => info.name === name)?.[0];
  if (id === undefined) throw new Error(`no ${name} in ${game}`);
  return { name, guid: id, type: 1, abilityIcon: "inv_potion_32.jpg", totalUptime: MINUTE * share, totalUses: 1 };
}

const oiled = (...enchants: number[]) => {
  const gear: unknown[] = Array.from({ length: 19 }, (_, slot) => ({ id: 100 + slot }));
  enchants.forEach((temporaryEnchant, i) => (gear[15 + i] = { id: 1, temporaryEnchant }));
  return gear as WCLCombatantInfoEvent["gear"];
};

type Kind = Pick<ConsumableCheckRaider, "className" | "spec" | "role">;
const HUNTER: Kind = { className: "Hunter", spec: "BeastMastery", role: "Physical" };
const FROST_MAGE: Kind = { className: "Mage", spec: "Frost", role: "Caster" };
const PRIEST: Kind = { className: "Priest", spec: "Holy", role: "Healer" };
const PALADIN: Kind = { className: "Paladin", spec: "Holy", role: "Healer" };
const TANK: Kind = { className: "Warrior", spec: "Protection", role: "Tank" };

function raider(kind: Kind, pulls: WCLBuffEntry[][], gear?: WCLCombatantInfoEvent["gear"]): ConsumableCheckRaider {
  return { ...kind, pulls: pulls.map((buffs, i) => ({ fight: FIGHTS[i], buffs, gear })) };
}

const forever = (kind: Kind, names: string[]) =>
  buildConsumableChecks("forever", [raider(kind, [names.map((name) => buff("forever", name))])])[0];

const state = (check: CLAConsumableCheck, pulls = 1, selected: number | "all" = "all") =>
  consumableState(
    { consumableCheck: check, fightData: FIGHTS.slice(0, pulls).map(({ id }) => ({ fightId: id })) as never },
    selected,
  )!;
const need = (check: CLAConsumableCheck, key: string, pulls = 1) => {
  const found = state(check, pulls).needs.find((n) => n.key === key);
  if (!found) throw new Error(`no ${key} need`);
  return found;
};

describe("what each spec is checked for in WoW Forever", () => {
  it.each([
    [HUNTER, ["flask", "agility", "crit", "food", "weapon"]],
    [{ ...HUNTER, className: "Rogue" }, ["flask", "agility", "attackPower", "crit", "food", "weapon"]],
    [{ ...TANK, spec: "Fury", role: "Physical" }, ["flask", "strength", "attackPower", "crit", "food", "weapon"]],
    [{ ...HUNTER, className: "Druid" }, ["flask", "strengthOrAgility", "attackPower", "crit", "food", "weapon"]],
    [
      { className: "Paladin", spec: "Retribution", role: "Physical" },
      ["flask", "strength", "attackPower", "spellPower", "crit", "food", "weapon"],
    ],
    [FROST_MAGE, ["flask", "spellPower", "crit", "food", "weapon"]],
    [PRIEST, ["flask", "healing", "manaRegen", "crit", "food", "weapon"]],
    [TANK, ["flask", "health", "armor", "food", "weapon"]],
  ] as [Kind, string[]][])("%o", (kind, keys) => {
    expect(forever(kind, []).needs.map((n) => n.key)).toEqual(keys);
  });
});

describe("what it says an item gives", () => {
  const gives = (guid: number) =>
    buildConsumableChecks("forever", [raider(HUNTER, [[{ ...buff("forever", "Elixir of the Mongoose"), guid }]])])[0]
      .used[0].gives;

  it("names the stat alone for food whose amount the game data doesn't have", () => {
    expect(gives(1248406)).toBe("stamina");
    expect(gives(1249523)).toBe("crit");
    expect(gives(24870)).toBe("stamina, spirit");
  });

  it("gives the amount for food that has one", () => {
    expect(gives(1225779)).toBe("25 agility, 10 stamina");
  });

  it("adds what the newer flasks give in the current raids", () => {
    expect(gives(1293741)).toBe("30 stamina, 2% crit in Hyjal and Barrow Deeps");
  });
});

describe("one elixir can cover several things", () => {
  it("counts Mongoose as agility and crit, and says what it gives", () => {
    const check = forever(HUNTER, ["Elixir of the Mongoose"]);
    expect(check.used).toHaveLength(1);
    expect(check.used[0]).toMatchObject({ gives: "25 agility, 2% crit", covers: ["agility", "crit"], icon: "inv_potion_32" });
    expect(need(check, "crit").covered).toBe(1);
  });

  it("takes any of the crit elixirs as crit", () => {
    for (const name of ["Mongoose", "Grizzly", "Owl", "Whale"]) {
      expect(need(forever(HUNTER, [`Elixir of the ${name}`]), "crit").covered).toBe(1);
    }
  });

  it("counts Phalanx as health and armor", () => {
    expect(forever(TANK, ["Elixir of the Phalanx"]).used[0].covers).toEqual(["health", "armor"]);
  });

  it("only counts a school's elixir for someone who casts it", () => {
    expect(forever(FROST_MAGE, ["Elixir of Frost Power"]).used[0].covers).toEqual(["spellPower"]);
    expect(forever(FROST_MAGE, ["Elixir of Fire Power"]).used[0].covers).toEqual([]);
  });

  it("counts spirit as mana for a Priest and not for a Paladin", () => {
    expect(forever(PRIEST, ["Elixir of Greater Spirit"]).used[0].covers).toEqual(["manaRegen"]);
    expect(forever(PALADIN, ["Elixir of Greater Spirit"]).used[0].covers).toEqual([]);
  });

  it("counts a juju, and lists a potion as extra", () => {
    const check = forever({ ...HUNTER, className: "Rogue" }, ["Juju Might", "Major Frenzy Potion"]);
    expect(need(check, "attackPower").used.map((u) => u.name)).toEqual(["Juju Might"]);
    expect(state(check).also.map((u) => u.name)).toEqual(["Major Frenzy Potion"]);
  });

  it("doesn't take a flask's or food's stats for an elixir's", () => {
    const check = forever(FROST_MAGE, ["Flask of Supreme Power"]);
    expect(check.used[0].covers).toEqual(["flask"]);
    expect(need(check, "spellPower").covered).toBe(0);
  });
});

describe("an elixir that adds nothing", () => {
  const outdone = (check: CLAConsumableCheck) =>
    Object.fromEntries(check.used.filter((u) => u.outdoneBy).map((u) => [u.name, u.outdoneBy]));

  it("is one whose every effect another elixir matches", () => {
    expect(outdone(forever(HUNTER, ["Elixir of the Mongoose", "Elixir of Greater Agility"]))).toEqual({
      "Elixir of Greater Agility": "Elixir of the Mongoose",
    });
    expect(outdone(forever(TANK, ["Elixir of the Phalanx", "Elixir of Greater Fortitude", "Elixir of Greater Defense"]))).toEqual({
      "Elixir of Greater Fortitude": "Elixir of the Phalanx",
      "Elixir of Greater Defense": "Elixir of the Phalanx",
    });
  });

  it("comes after the one that counts", () => {
    const check = forever(HUNTER, ["Elixir of Greater Agility", "Elixir of the Mongoose"]);
    expect(need(check, "agility").used.map((u) => u.name)).toEqual([
      "Elixir of the Mongoose",
      "Elixir of Greater Agility",
    ]);
  });

  it("isn't one that still adds something", () => {
    // The crit counts once, but one gives agility and the other intellect.
    expect(outdone(forever(HUNTER, ["Elixir of the Mongoose", "Elixir of the Owl"]))).toEqual({});
    expect(outdone(forever(TANK, ["Elixir of Greater Fortitude", "Elixir of Greater Defense"]))).toEqual({});
  });

  it("isn't a scroll or a juju, because how those stack isn't settled", () => {
    expect(outdone(forever(TANK, ["Elixir of Brute Force", "Juju Power", "Scroll of Strength IV"]))).toEqual({});
  });

  it("isn't one that ran out before the other was drunk", () => {
    const [check] = buildConsumableChecks("forever", [
      raider(HUNTER, [[buff("forever", "Elixir of the Mongoose", 0.5), buff("forever", "Elixir of Greater Agility", 0.5)]]),
    ]);
    expect(outdone(check)).toEqual({});
  });
});

describe("what counts as a gap", () => {
  it("is no flask and no elixir, no food, or no weapon buff", () => {
    const gaps = (check: CLAConsumableCheck) => state(check).needs.filter((n) => n.gaps > 0).map((n) => n.key);
    expect(gaps(forever(HUNTER, []))).toEqual(["flask", "food", "weapon"]);
    // Elixirs stand in for a flask, as on the audit's stage.
    expect(gaps(forever(HUNTER, ["Elixir of Greater Agility"]))).toEqual(["food", "weapon"]);
  });

  it("is counted by the pull, and only over the pulls they were in", () => {
    const [check] = buildConsumableChecks("forever", [
      raider(HUNTER, [[buff("forever", "Flask of the Titans")], [buff("forever", "Elixir of the Mongoose")], []]),
    ]);
    expect(need(check, "flask", 3)).toMatchObject({ covered: 1, gaps: 1 });
    expect(need(check, "crit", 3)).toMatchObject({ covered: 1, gaps: 0 });
    expect(state(check, 3, 2).needs.find((n) => n.key === "flask")).toMatchObject({ covered: 0, gaps: 0 });
    expect(consumableState({ consumableCheck: check, fightData: [] }, "all")).toBeNull();
  });
});

describe("weapon buffs", () => {
  it("names each one from the gear, once", () => {
    const [[oil, oilName], [stone, stoneName]] = [...getGameData("forever").temporaryEnchantNames].filter(
      ([, name], i, all) => all.findIndex(([, n]) => n === name) === i,
    );
    const names = (...ids: number[]) =>
      buildConsumableChecks("forever", [raider(HUNTER, [[]], oiled(...ids))])[0].used.map((u) => u.name);
    expect(names(oil, stone).sort()).toEqual([oilName, stoneName].sort());
    expect(names(oil, oil)).toEqual([oilName]);
  });
});

describe("what the others used", () => {
  it("is the most used thing that suits the spec", () => {
    const with_ = (kind: Kind, name: string) => raider(kind, [[buff("forever", name)]]);
    const [mage] = buildConsumableChecks("forever", [
      raider(FROST_MAGE, [[]]),
      with_(HUNTER, "Elixir of the Mongoose"),
      with_(HUNTER, "Elixir of the Mongoose"),
      with_(FROST_MAGE, "Elixir of the Owl"),
    ]);
    // Mongoose has the same crit, but nobody would tell a Mage to drink it.
    expect(mage.needs.find((n) => n.key === "crit")?.example).toBe("Elixir of the Owl");
    expect(mage.needs.find((n) => n.key === "spellPower")?.example).toBeNull();
    expect(mage.needs.find((n) => n.key === "food")?.example).toBeNull();
  });

  it("is what does the most for the spec, before what most of the raid used", () => {
    const elixir = (name: string) => [[buff("forever", name)]];
    const checks = buildConsumableChecks("forever", [
      raider(HUNTER, [[]]),
      raider(TANK, elixir("Elixir of the Grizzly")),
      raider(TANK, elixir("Elixir of the Grizzly")),
      raider(HUNTER, elixir("Elixir of the Mongoose")),
    ]);
    expect(checks[0].needs.find((n) => n.key === "crit")?.example).toBe("Elixir of the Mongoose");
  });
});

describe("the other games", () => {
  it("checks TBC for both elixirs, and a flask counts as both", () => {
    const tbc = (names: string[]) =>
      buildConsumableChecks("tbc", [raider(HUNTER, [names.map((name) => buff("tbc", name))])])[0];
    expect(tbc([]).needs.map((n) => n.key)).toEqual(["battle", "guardian", "food", "weapon"]);
    const flasked = tbc(["Flask of Supreme Power"]);
    expect(flasked.used[0]).toMatchObject({ covers: ["battle", "guardian"], gives: "" });
    expect(need(flasked, "guardian").gaps).toBe(0);
  });

  it("checks Classic for a flask or elixirs, and Mists for no weapon buff", () => {
    const keys = (game: GameVersionId) => buildConsumableChecks(game, [raider(HUNTER, [[]])])[0].needs.map((n) => n.key);
    expect(keys("classic")).toEqual(["flask", "elixirs", "food", "weapon"]);
    expect(keys("mists")).toEqual(["battle", "guardian", "food"]);
  });
});
