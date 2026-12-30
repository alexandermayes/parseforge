import { describe, it, expect } from "vitest";
import {
  analyzeBuffsAgainstAverage,
  analyzeDps,
  analyzeTalentConsensus,
  analyzeTalents,
  analyzeTopEnchants,
  generateSuggestions,
} from "./analysis-engine";
import { getGameData } from "./game-data";
import type {
  WCLRanking,
  DpsComparison,
  GearAnalysis,
  ConsumableStatus,
  CastAnalysis,
  HealerComparison,
  TopPlayerFullData,
  WCLBuffEntry,
  WCLCombatantInfoEvent,
  WCLGearItem,
} from "./wcl-types";

// analyzeDps only reads `.amount` off each ranking, so minimal fixtures suffice.
const ranks = (amounts: number[]): WCLRanking[] =>
  amounts.map((amount) => ({ amount }) as unknown as WCLRanking);

describe("analyzeDps", () => {
  it("has nothing to compare with when there are no rankings", () => {
    // 1,000,000 damage over 10s = 100,000 DPS.
    const r = analyzeDps(1_000_000, 10_000, []);
    expect(r.playerDps).toBe(100_000);
    expect(r.percentile).toBeNull();
    expect(r.sampleSize).toBe(0);
    expect(r.gapToMedian).toBe(0);
    expect(r.gapToTop).toBe(0);
  });

  it("measures the gaps to the ranked parses", () => {
    // 1,200,000 over 10s = 120,000 DPS, above 2 of 3 ranked parses.
    const r = analyzeDps(1_200_000, 10_000, ranks([80_000, 100_000, 130_000]));
    expect(r.playerDps).toBe(120_000);
    expect(r.medianDps).toBe(100_000);
    expect(r.topDps).toBe(130_000);
    expect(r.sampleSize).toBe(3);
    expect(r.gapToMedian).toBe(-20); // 20% above median
    expect(r.gapToTop).toBe(8); // ~7.7% below top
  });

  it("reports Warcraft Logs' percentile and never works one out from the top parses", () => {
    // The fetched rankings are only the top 100: beating two of three of them
    // says nothing about where a parse sits among everyone.
    const field = ranks([80_000, 100_000, 130_000]);
    expect(analyzeDps(1_200_000, 10_000, field, 98.6).percentile).toBe(98);
    expect(analyzeDps(1_200_000, 10_000, field, 100).percentile).toBe(100);
    expect(analyzeDps(1_200_000, 10_000, field, null).percentile).toBeNull();
  });
});

// generateSuggestions only reads specific fields off each argument, so
// minimal, individually-overridable fixtures suffice — mirrors `ranks()`'s
// idiom above.
const dpsFixture = (overrides: Partial<DpsComparison> = {}): DpsComparison => ({
  playerDps: 1000,
  medianDps: 1000,
  topDps: 1000,
  percentile: 50,
  sampleSize: 100,
  gapToMedian: 0,
  gapToTop: 0,
  fightDuration: 300_000,
  ...overrides,
});

const gearFixture = (overrides: Partial<GearAnalysis> = {}): GearAnalysis => ({
  slots: [],
  playerAvgIlvl: 0,
  missingEnchants: 0,
  ...overrides,
});

const consumablesFixture = (overrides: Partial<ConsumableStatus> = {}): ConsumableStatus => ({
  flask: true,
  food: true,
  weaponEnhancement: true,
  ...overrides,
});

// ratio 0.95 — well within the 0.85 active-time threshold, so the DPS-shaped
// active-time rule never fires against this fixture.
const healthyCasts: CastAnalysis = { casts: [], playerActiveTime: 190, topActiveTime: 200 };
// ratio 0.5 — clears the 0.85 active-time threshold, so this fixture fires
// the active-time rule for a DPS role and must NOT fire it for a healer.
const failingCasts: CastAnalysis = { casts: [], playerActiveTime: 100, topActiveTime: 200 };

const healerFixture = (overrides: Partial<HealerComparison> = {}): HealerComparison => ({
  effectiveHps: 1000,
  overhealPercent: 20,
  activityPercent: 80,
  topOverhealPercent: 20,
  topActivityPercent: 80,
  topSampleCount: 5,
  hasHealing: true,
  ...overrides,
});

describe("generateSuggestions — healer rules (D-07)", () => {
  const healingOnly = (result: ReturnType<typeof generateSuggestions>) =>
    result.filter((s) => s.category === "healing");

  it("Test 1: fires exactly the high-overheal rule when overheal is far above top healers", () => {
    const healer = healerFixture({ overhealPercent: 40, topOverhealPercent: 20 });
    const result = generateSuggestions(
      "tbc",
      dpsFixture(),
      gearFixture(),
      consumablesFixture(),
      healthyCasts,
      "healer",
      healer
    );
    const fired = healingOnly(result);
    expect(fired).toHaveLength(1);
    expect(fired[0].title).toBe("High overheal");
  });

  it("Test 2: fires exactly the low-uptime rule when uptime is far below top healers", () => {
    const healer = healerFixture({ activityPercent: 50, topActivityPercent: 80 });
    const result = generateSuggestions(
      "tbc",
      dpsFixture(),
      gearFixture(),
      consumablesFixture(),
      healthyCasts,
      "healer",
      healer
    );
    const fired = healingOnly(result);
    expect(fired).toHaveLength(1);
    expect(fired[0].title).toBe("Low healing uptime");
  });

  it("Test 3: fires exactly the gear-and-consumables rule for an effective-HPS gap with in-line overheal/uptime", () => {
    const healer = healerFixture(); // overheal/uptime equal to top — in line
    const dps = dpsFixture({ gapToTop: 15, gapToMedian: 12 });
    const result = generateSuggestions(
      "tbc",
      dps,
      gearFixture(),
      consumablesFixture(),
      healthyCasts,
      "healer",
      healer
    );
    const fired = healingOnly(result);
    expect(fired).toHaveLength(1);
    expect(fired[0].title).toBe("HPS gap behind top healers");
  });

  it("Test 4: fires no healer rule when overheal, uptime and HPS gap are all in line", () => {
    const healer = healerFixture();
    const dps = dpsFixture({ gapToTop: 2, gapToMedian: 1 });
    const result = generateSuggestions(
      "tbc",
      dps,
      gearFixture(),
      consumablesFixture(),
      healthyCasts,
      "healer",
      healer
    );
    expect(healingOnly(result)).toHaveLength(0);
  });

  it("Test 5: a healer never receives the active-time rule, whatever their cast analysis says", () => {
    const result = generateSuggestions(
      "tbc",
      dpsFixture(),
      gearFixture(),
      consumablesFixture(),
      failingCasts, // would trigger the active-time rule for a DPS role
      "healer",
      healerFixture()
    );
    expect(result.some((s) => s.category === "casts")).toBe(false);
  });

  it("Test 6: a damage dealer with the same cast analysis still receives the active-time rule", () => {
    const result = generateSuggestions(
      "tbc",
      dpsFixture(),
      gearFixture(),
      consumablesFixture(),
      failingCasts,
      "dps"
    );
    expect(result.some((s) => s.category === "casts")).toBe(true);
  });

  it("Test 7: every fired healer suggestion's description contains both the player's own value and the top value for that metric", () => {
    // Overheal rule
    const overhealResult = generateSuggestions(
      "tbc",
      dpsFixture(),
      gearFixture(),
      consumablesFixture(),
      healthyCasts,
      "healer",
      healerFixture({ overhealPercent: 40, topOverhealPercent: 20 })
    );
    const overhealSuggestion = healingOnly(overhealResult)[0];
    expect(overhealSuggestion.description).toContain("40%");
    expect(overhealSuggestion.description).toContain("20%");

    // Uptime rule
    const uptimeResult = generateSuggestions(
      "tbc",
      dpsFixture(),
      gearFixture(),
      consumablesFixture(),
      healthyCasts,
      "healer",
      healerFixture({ activityPercent: 50, topActivityPercent: 80 })
    );
    const uptimeSuggestion = healingOnly(uptimeResult)[0];
    expect(uptimeSuggestion.description).toContain("50%");
    expect(uptimeSuggestion.description).toContain("80%");

    // Effective-HPS gap rule
    const gapDps = dpsFixture({ gapToTop: 15, playerDps: 900, topDps: 1050 });
    const gapResult = generateSuggestions(
      "tbc",
      gapDps,
      gearFixture(),
      consumablesFixture(),
      healthyCasts,
      "healer",
      healerFixture()
    );
    const gapSuggestion = healingOnly(gapResult)[0];
    expect(gapSuggestion.description).toContain("900");
    expect(gapSuggestion.description).toContain("1050");
  });

  it("Test 8: no healer rule fires when the top-healer sample count is zero", () => {
    const healer = healerFixture({
      overhealPercent: 90,
      topOverhealPercent: 5,
      activityPercent: 10,
      topActivityPercent: 90,
      topSampleCount: 0,
    });
    const dps = dpsFixture({ gapToTop: 50, gapToMedian: 50 });
    const result = generateSuggestions(
      "tbc",
      dps,
      gearFixture(),
      consumablesFixture(),
      healthyCasts,
      "healer",
      healer
    );
    expect(healingOnly(result)).toHaveLength(0);
  });

  it("Test 9: healer suggestions sort into the existing priority order alongside gear and consumable suggestions", () => {
    // High-priority overheal rule (ratio 2.0 >= the 1.5 high threshold) plus
    // a medium-priority missing-enchant suggestion.
    const healer = healerFixture({ overhealPercent: 40, topOverhealPercent: 20 });
    const gear = gearFixture({
      missingEnchants: 1,
      slots: [
        {
          slot: 0,
          slotName: "Head",
          playerItem: null,
          topItem: null,
          isSame: false,
          playerEnchant: null,
          missingEnchant: true,
        },
      ],
    });
    const result = generateSuggestions(
      "tbc",
      dpsFixture(),
      gear,
      consumablesFixture(),
      healthyCasts,
      "healer",
      healer
    );
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    for (let i = 1; i < result.length; i++) {
      expect(priorityOrder[result[i - 1].priority]).toBeLessThanOrEqual(
        priorityOrder[result[i].priority]
      );
    }
    expect(result.some((s) => s.category === "healing" && s.priority === "high")).toBe(true);
  });

  it("Test 10: no healer rule fires when the player recorded no healing this fight (hasHealing: false)", () => {
    // Mirrors a healer who died pre-pull or was off-role: every other field on
    // this fixture is "meaningless, not measured" per hasHealing's contract
    // (lib/wcl-types.ts), so zero activity/overheal must not read as a real
    // uptime or overheal gap (CR-01).
    const healer = healerFixture({
      hasHealing: false,
      overhealPercent: 0,
      activityPercent: 0,
    });
    const dps = dpsFixture({ gapToTop: 50, gapToMedian: 50 });
    const result = generateSuggestions(
      "tbc",
      dps,
      gearFixture(),
      consumablesFixture(),
      healthyCasts,
      "healer",
      healer
    );
    expect(healingOnly(result)).toHaveLength(0);
  });
});

// ─── Comparing with the top players ──────────────────────────────────

const topPlayer = (name: string, fields: Partial<TopPlayerFullData> = {}): TopPlayerFullData => ({
  name,
  ranking: { name, spec: "Fury", amount: 1000 } as unknown as WCLRanking,
  duration: 100_000,
  throughputEntries: [],
  buffEntries: [],
  castEntries: [],
  ...fields,
});

describe("analyzeTopEnchants", () => {
  const CHEST = 4;
  const FEET = 7;
  const named = [...getGameData("forever").enchantNames];
  const [first, second] = [named[0], named.find(([, name]) => name !== named[0][1])!];
  const gear = (enchants: Record<number, number | string>) =>
    Array.from({ length: 19 }, (_, slot) => ({
      id: 1000 + slot,
      quality: "epic",
      icon: "",
      name: `Item ${slot}`,
      permanentEnchant: enchants[slot],
    }));
  const ranked = (enchants: Record<number, number | string>) => ({ gear: gear(enchants) }) as unknown as WCLRanking;
  const mine = (enchants: Record<number, number>) => gear(enchants) as unknown as WCLGearItem[];

  it("counts each slot's enchants over the ranked players, most used first, and marks the raider's", () => {
    const { slots, sampleSize } = analyzeTopEnchants(
      "forever",
      mine({ [CHEST]: second[0] }),
      // Rankings send some numbers as text.
      [ranked({ [CHEST]: String(first[0]) }), ranked({ [CHEST]: first[0], [FEET]: second[0] }), ranked({ [CHEST]: second[0] })],
      [],
    );
    expect(sampleSize).toBe(3);
    expect(slots).toEqual([
      {
        slot: CHEST,
        enchants: [
          { name: first[1], count: 2, isPlayers: false },
          { name: second[1], count: 1, isPlayers: true },
        ],
      },
      { slot: FEET, enchants: [{ name: second[1], count: 1, isPlayers: false }] },
    ]);
  });

  it("falls back to the top players' own pulls when the rankings list no enchants", () => {
    const pull = { gear: gear({ [CHEST]: first[0] }) } as unknown as WCLCombatantInfoEvent;
    const { slots, sampleSize } = analyzeTopEnchants(
      "forever",
      mine({}),
      Array.from({ length: 50 }, () => ranked({})),
      [topPlayer("Aru", { combatantInfo: pull }), topPlayer("Bex", { combatantInfo: pull }), topPlayer("Cyd")],
    );
    expect(sampleSize).toBe(2);
    expect(slots).toEqual([{ slot: CHEST, enchants: [{ name: first[1], count: 2, isPlayers: false }] }]);
  });

  it("leaves out an enchant it can't name, and says nothing when nobody has one", () => {
    expect(analyzeTopEnchants("forever", mine({}), [ranked({ [CHEST]: 99_999_999 })], [])).toEqual({
      slots: [],
      sampleSize: 1,
    });
    expect(analyzeTopEnchants("forever", mine({}), [ranked({})], [])).toEqual({ slots: [], sampleSize: 0 });
  });
});

describe("analyzeTalents", () => {
  const forever = [...getGameData("forever").talents].filter(([, t]) => t.maxRank >= 2);
  const pull = (ranks: Array<[number, number]>) =>
    ({
      talents: [],
      talentTree: ranks.map(([index, rank]) => ({ id: forever[index][0], rank })),
    }) as unknown as WCLCombatantInfoEvent;
  const compare = (player: WCLCombatantInfoEvent | undefined, tops: TopPlayerFullData[]) =>
    analyzeTalents({
      gameVersion: "forever",
      playerClass: "Warrior",
      playerSpec: "Fury",
      playerInfo: player,
      playerTalents: [],
      topPlayersData: tops,
    });

  it("compares with the closest top build, not simply the highest ranked", () => {
    const result = compare(pull([[0, 2], [1, 2]]), [
      topPlayer("Different", { combatantInfo: pull([[2, 2], [3, 2]]) }),
      topPlayer("Similar", { combatantInfo: pull([[0, 2], [1, 1], [2, 1]]) }),
    ]);
    expect(result.topPlayer?.name).toBe("Similar");
    expect(result.matchPercentage).toBe(75);
    expect(result.totalDiffs).toBe(1);
    expect(result.diffs.map((d) => [d.name, d.playerPoints, d.topPoints])).toEqual([
      [forever[1][1].name, 2, 1],
      [forever[2][1].name, 0, 1],
    ]);
  });

  it("claims no match when the log holds no build to compare", () => {
    const result = compare(undefined, [topPlayer("Top", { combatantInfo: pull([[0, 2]]) })]);
    expect(result).toMatchObject({ topPlayer: null, matchPercentage: null, diffs: [] });
    expect(result.treeSummary).toBeUndefined();
  });

  it("leaves the talent list empty where logs only hold points per tree", () => {
    const trees = (...points: number[]) =>
      ({ talents: points.map((id) => ({ id, icon: "" })) }) as unknown as WCLCombatantInfoEvent;
    const result = analyzeTalents({
      gameVersion: "tbc",
      playerClass: "Warrior",
      playerSpec: "Fury",
      playerInfo: trees(17, 44, 0),
      playerTalents: [],
      topPlayersData: [topPlayer("Top", { combatantInfo: trees(20, 41, 0) })],
    });
    expect(result.diffs).toEqual([]);
    expect(result.totalDiffs).toBe(3);
    expect(result.treeSummary).toEqual({
      playerDistribution: [17, 44, 0],
      topDistribution: [20, 41, 0],
      treeNames: ["Arms", "Fury", "Protection"],
    });
  });

  it("counts how many top players take each talent, out of the ones whose build is known", () => {
    const consensus = analyzeTalentConsensus(
      "forever",
      pull([[0, 2]]),
      [],
      [
        topPlayer("A", { combatantInfo: pull([[0, 2], [1, 2]]) }),
        topPlayer("B", { combatantInfo: pull([[1, 2]]) }),
        topPlayer("No build"),
      ],
      [],
    );
    expect(consensus.sampleSize).toBe(2);
    expect(consensus.talents).toEqual([
      { name: forever[1][1].name, id: forever[1][0], percentage: 100, playerHasTalent: false },
      { name: forever[0][1].name, id: forever[0][0], percentage: 50, playerHasTalent: true },
    ]);
    expect(consensus.matchPercentage).toBe(50);
  });
});

describe("analyzeBuffsAgainstAverage", () => {
  const buff = (name: string, guid: number, totalUptime = 100_000) =>
    ({ name, guid, totalUptime, totalUses: 1, type: 1, abilityIcon: "" }) as WCLBuffEntry;

  it("treats two ranks of one buff as the same buff", () => {
    const result = analyzeBuffsAgainstAverage(
      "tbc",
      [buff("Flurry", 12966)],
      [topPlayer("Top", { buffEntries: [buff("Flurry", 12970)] })],
      100_000,
    );
    expect(result.missingBuffs).toEqual([]);
    expect(result.buffs).toHaveLength(1);
    expect(result.buffs[0].playerUptime).toBe(100);
  });

  it("does not call a long raid buff missing in Forever, whose logs leave them out", () => {
    const [fortitude] = [buff("Power Word: Fortitude", 10938)];
    const tops = [topPlayer("Top", { buffEntries: [fortitude, buff("Flurry", 12970)] })];
    expect(analyzeBuffsAgainstAverage("forever", [], tops, 100_000).missingBuffs).toEqual(["Flurry"]);
    expect(analyzeBuffsAgainstAverage("tbc", [], tops, 100_000).missingBuffs).toContain(
      "Power Word: Fortitude",
    );
  });
});
