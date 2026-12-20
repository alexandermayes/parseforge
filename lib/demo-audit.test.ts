import { describe, expect, it } from "vitest";
import { buildCLAResult } from "./cla-engine";
import { DEMO_AUDIT } from "./demo-audit";
import { DEMO_REPORT } from "./demo-report";
import type { WCLCombatantInfoEvent, WCLPlayerDetails } from "./wcl-types";
import demoRaidOverview from "./__fixtures__/demo-raid-overview.json";
import demoRaidCombatantInfo from "./__fixtures__/demo-raid-combatant-info.json";

const report = demoRaidOverview.reportData.report;
const fight = report.fights[0];
const details = report.playerDetails as unknown as { data: { playerDetails: Record<string, WCLPlayerDetails[]> } };

describe("DEMO_AUDIT", () => {
  it("shows the enchants the audit finds missing on the recorded pull", () => {
    expect(fight.id).toBe(DEMO_REPORT.fight);

    const { players } = buildCLAResult({
      playerDetails: Object.values(details.data.playerDetails).flat(),
      fights: [{ id: fight.id, name: fight.name, duration: fight.endTime - fight.startTime }],
      buffData: { [fight.id]: {} },
      combatantData: {
        [fight.id]: demoRaidCombatantInfo.reportData.report.combatantInfo.data as unknown as WCLCombatantInfoEvent[],
      },
      gameVersion: "tbc",
    });
    const found = players.map(
      (p) => `${p.className} ${p.gearIssues.filter((i) => i.issueType === "missing_enchant").length}`,
    );

    expect(DEMO_AUDIT.raid.map((r) => `${r.className} ${r.missing}`).sort()).toEqual(found.sort());
  });

  it("lists the worst first", () => {
    const missing = DEMO_AUDIT.raid.map((r) => r.missing);
    expect(missing).toEqual([...missing].sort((a, b) => b - a));
  });
});
