import { describe, expect, it } from "vitest";
import { computeAwards } from "./awards-engine";
import { getPerformanceGrade } from "./constants";
import { DEMO_AWARDS, DEMO_BOSS, DEMO_RAIDERS } from "./demo-pull";
import { DEMO_AUDIT } from "./demo-audit";
import { buildRaidOverview } from "./raid-overview-engine";
import { spacedName } from "./utils";
import { parsePlayerSpec } from "./wcl-helpers";
import type { WCLCombatantInfoEvent, WCLPlayerDetails } from "./wcl-types";
import demoRaidOverview from "./__fixtures__/demo-raid-overview.json";
import demoRaidCombatantInfo from "./__fixtures__/demo-raid-combatant-info.json";

const report = demoRaidOverview.reportData.report;
const fight = report.fights[0];
const length = fight.endTime - fight.startTime;
const raiders = Object.values(
  (report.playerDetails as unknown as { data: { playerDetails: Record<string, WCLPlayerDetails[]> } }).data
    .playerDetails,
).flat();

describe("the example pull on the home page", () => {
  it("is the recorded one", () => {
    expect(DEMO_BOSS).toBe(fight.name);
  });

  it.each(DEMO_RAIDERS)("has the $className's real numbers", (raider) => {
    const details = raiders.find((r) => r.id === raider.source)!;
    expect(details.type).toBe(raider.className);
    expect(spacedName(parsePlayerSpec(details))).toBe(raider.spec);

    const table = raider.unit === "HPS" ? report.healing : report.damage;
    const { total } = table.data.entries.find((e) => e.id === raider.source)!;
    expect(Math.round(total / (length / 1000))).toBe(raider.perSecond);
    expect(getPerformanceGrade(raider.score)).toBe(raider.grade);
  });

  it("gives out the awards the raid view gives out", () => {
    const overview = buildRaidOverview({
      gameVersion: "tbc",
      playerDetails: raiders,
      damageEntries: report.damage.data.entries,
      healingEntries: report.healing.data.entries,
      deathEntries: report.deaths.data.entries,
      damageTakenEntries: report.damageTaken.data.entries,
      combatantInfoEvents: demoRaidCombatantInfo.reportData.report.combatantInfo
        .data as unknown as WCLCombatantInfoEvent[],
      deathEvents: [],
      fightDuration: length,
      fightStartTime: fight.startTime,
      encounterName: fight.name,
    });
    const { awards } = computeAwards(overview, { name: fight.name, outcome: { kill: true, bossPercentage: 0 } });

    for (const shown of DEMO_AWARDS) {
      const award = awards.find((a) => a.title === shown.title)!;
      expect(award.stat).toBe(shown.stat);
      expect(award.winners.length + award.extraWinnerCount).toBe(shown.winners);
      if (shown.className) expect(award.winners[0].className).toBe(shown.className);
    }
  });

  it("agrees with the audit's picture on who had no flask", () => {
    expect(DEMO_AWARDS.find((a) => a.stat === "no flask")?.winners).toBe(DEMO_AUDIT.noFlask);
  });
});
