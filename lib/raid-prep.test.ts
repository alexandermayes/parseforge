import { describe, expect, it } from "vitest";
import { buildRaidOverview } from "./raid-overview-engine";
import { buildRaidPrep } from "./raid-prep";
import type { WCLCombatantInfoEvent, WCLPlayerDetails } from "./wcl-types";
import { flattenPlayerDetails } from "./wcl-helpers";
import demoRaidOverview from "./__fixtures__/demo-raid-overview.json";
import demoRaidCombatantInfo from "./__fixtures__/demo-raid-combatant-info.json";

// Real buff ids: Flask of Relentless Assault, Well Fed, Elixir of Major Agility
// (battle) and Elixir of Major Defense (guardian).
const FLASK = 28520;
const FOOD = 33261;
const BATTLE = 28497;
const GUARDIAN = 28502;
const SHARPENED = [{ id: 1, slot: 15, temporaryEnchant: 2713 }];

const player = (id: number, name = `P${id}`) =>
  ({ id, name, type: "Rogue", icon: "Rogue-Combat", specs: ["Combat"], group: "dps" }) as unknown as WCLPlayerDetails;

const event = (sourceID: number, fight: number, auras: number[], gear: unknown[] = SHARPENED) =>
  ({ timestamp: fight * 1000, type: "combatantinfo", sourceID, fight, auras, gear }) as unknown as WCLCombatantInfoEvent;

const count = (events: WCLCombatantInfoEvent[], fightIds: number[], players = [player(1)]) =>
  buildRaidPrep({ gameVersion: "tbc", playerDetails: players, fightIds, combatantInfoEvents: events });

describe("buildRaidPrep", () => {
  it("counts the pulls each buff was missing on, one category at a time", () => {
    const { raiders, pulls } = count(
      [event(1, 1, [FLASK, FOOD]), event(1, 2, [FLASK]), event(1, 3, [], [])],
      [1, 2, 3],
    );
    expect(pulls).toBe(3);
    expect(raiders[0]).toMatchObject({
      pulls: 3,
      missed: { flask: 1, food: 2, weaponEnhancement: 1 },
      totalMissed: 4,
    });
  });

  it("takes an elixir pair for a flask, but not one on its own", () => {
    const { raiders } = count([event(1, 1, [BATTLE, GUARDIAN, FOOD]), event(1, 2, [BATTLE, FOOD])], [1, 2]);
    expect(raiders[0].missed.flask).toBe(1);
  });

  it("doesn't hold a pull someone sat out against them", () => {
    const { raiders } = count(
      [event(1, 1, []), event(1, 2, []), event(2, 2, [FLASK, FOOD])],
      [1, 2],
      [player(1), player(2)],
    );
    expect(raiders.map((r) => [r.name, r.pulls, r.missed.flask])).toEqual([
      ["P1", 2, 2],
      ["P2", 1, 0],
    ]);
  });

  it("names a raider the log has no buffs for, and counts nothing against them", () => {
    const result = count([event(1, 1, [FLASK])], [1], [player(1), player(2, "Ghost")]);
    expect(result.raiders.map((r) => r.name)).toEqual(["P1"]);
    expect(result.unrecorded).toEqual(["Ghost"]);
  });

  it("counts a pull once when its event is repeated, and ignores other fights", () => {
    const { raiders } = count([event(1, 1, []), event(1, 1, []), event(1, 9, [])], [1]);
    expect(raiders[0]).toMatchObject({ pulls: 1, missed: { flask: 1, food: 1, weaponEnhancement: 0 } });
  });

  it("has nothing to miss where the game has no weapon buffs", () => {
    const { raiders } = buildRaidPrep({
      gameVersion: "mists",
      playerDetails: [player(1)],
      fightIds: [1],
      combatantInfoEvents: [event(1, 1, [], [])],
    });
    expect(raiders[0].missed.weaponEnhancement).toBeNull();
    expect(raiders[0].totalMissed).toBe(2);
  });

  it("agrees with the roster for every raider on a recorded pull", () => {
    const report = demoRaidOverview.reportData.report;
    const fight = report.fights[0];
    const playerDetails = flattenPlayerDetails(
      report.playerDetails as unknown as Parameters<typeof flattenPlayerDetails>[0],
    );
    const combatantInfoEvents = demoRaidCombatantInfo.reportData.report.combatantInfo
      .data as unknown as WCLCombatantInfoEvent[];

    const roster = buildRaidOverview({
      gameVersion: "tbc",
      playerDetails,
      damageEntries: [],
      healingEntries: [],
      deathEntries: [],
      damageTakenEntries: [],
      combatantInfoEvents,
      fightDuration: fight.endTime - fight.startTime,
      fightStartTime: fight.startTime,
      encounterName: fight.name,
    }).players;
    const { raiders } = buildRaidPrep({
      gameVersion: "tbc",
      playerDetails,
      fightIds: [fight.id],
      combatantInfoEvents,
    });

    expect(raiders).toHaveLength(roster.length);
    expect(raiders.some((r) => r.totalMissed > 0)).toBe(true);
    for (const { sourceId, consumables } of roster) {
      const raider = raiders.find((r) => r.sourceId === sourceId)!;
      expect(raider.pulls).toBe(1);
      expect(raider.missed).toEqual({
        flask: consumables.flask ? 0 : 1,
        food: consumables.food ? 0 : 1,
        weaponEnhancement: consumables.weaponEnhancement ? 0 : 1,
      });
    }
  });
});
