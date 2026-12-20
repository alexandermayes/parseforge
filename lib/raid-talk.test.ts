import { describe, expect, it } from "vitest";
import { prepGaps, raidersToTalkTo } from "./raid-talk";
import type { RaidPlayerMetrics } from "./wcl-types";

const READY = { flask: true, food: true, weaponEnhancement: true };

const raider = (
  name: string,
  missingEnchants = 0,
  consumables: Partial<Record<keyof typeof READY, boolean | null>> = {},
) => ({ name, missingEnchants, consumables: { ...READY, ...consumables } }) as unknown as RaidPlayerMetrics;

describe("prepGaps", () => {
  it("lists what is missing, in the words of the game", () => {
    const gaps = prepGaps(raider("A", 1, { flask: false, food: false, weaponEnhancement: false }), "tbc");
    expect(gaps.map((g) => g.label)).toEqual([
      "No flask or elixir pair",
      "No food",
      "No weapon buff",
      "1 missing enchant",
    ]);
    expect(prepGaps(raider("A", 2, { flask: false }), "classic").map((g) => g.label)).toEqual([
      "No flask or elixir",
      "2 missing enchants",
    ]);
  });

  it("doesn't call something missing when the log can't show it", () => {
    expect(prepGaps(raider("A", 0, { flask: null, food: null, weaponEnhancement: null }), "forever")).toEqual([]);
  });
});

describe("raidersToTalkTo", () => {
  const names = (raid: RaidPlayerMetrics[]) => raidersToTalkTo(raid).map((r) => r.name);

  it("puts the least prepared first, three at most", () => {
    const raid = [
      raider("Enchants", 5),
      raider("Everything", 4, { flask: false, food: false, weaponEnhancement: false }),
      raider("Flask", 0, { flask: false }),
      raider("Both", 1, { flask: false, food: false }),
    ];
    expect(names(raid)).toEqual(["Everything", "Both", "Enchants"]);
  });

  it("leaves out one or two enchants, and a raid with nothing to say to anyone", () => {
    expect(names([raider("A", 2), raider("B", 0, { food: false }), raider("C")])).toEqual([]);
  });

  it("goes by name when two are as bad as each other", () => {
    expect(names([raider("B", 3), raider("A", 3)])).toEqual(["A", "B"]);
  });

  it("doesn't blame anyone for what the log can't show", () => {
    expect(names([raider("A", 0, { flask: null, food: null, weaponEnhancement: null })])).toEqual([]);
  });
});
