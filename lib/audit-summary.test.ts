import { describe, expect, it } from "vitest";
import { auditSummary } from "./audit-summary";
import type { CLAConsumableRow, CLAPlayerResult, CLAResult } from "./cla-types";

const ON = { present: true };
const OFF = { present: false };

const row = (over: Partial<Record<keyof CLAConsumableRow, unknown>> = {}) =>
  ({
    flask: ON,
    battleElixir: OFF,
    guardianElixir: OFF,
    elixirs: [],
    food: ON,
    ...over,
  }) as unknown as CLAConsumableRow;

const player = (name: string, pulls: CLAConsumableRow[], severities: string[] = [], itemId = 28_000) =>
  ({
    sourceId: name.charCodeAt(0),
    name,
    className: "Mage",
    fightData: pulls.map((consumables) => ({ consumables })),
    gearIssues: severities.map((severity) => ({ severity })),
    gearSnapshot: [{ itemId }],
  }) as unknown as CLAPlayerResult;

const summary = (players: CLAPlayerResult[], gameVersion: CLAResult["gameVersion"] = "tbc") =>
  auditSummary({ players, gameVersion });

describe("auditSummary", () => {
  it("counts raiders with something to fix, worst first, and leaves out notes", () => {
    const { raiders, needFixes } = summary([
      player("Ana", [row()], ["info"]),
      player("Cid", [row()], ["warning"]),
      player("Bob", [row()], ["error", "warning", "info"]),
    ]);
    expect(raiders.map((r) => [r.name, r.toFix])).toEqual([
      ["Bob", 2],
      ["Cid", 1],
      ["Ana", 0],
    ]);
    expect(needFixes).toBe(2);
  });

  it("says it doesn't know about gear, not that all is well, when the log has none", () => {
    expect(summary([player("Ana", [row()], [], 0)]).needFixes).toBeNull();
  });

  it("wants both elixirs where they come in pairs, and either one where they don't", () => {
    const one = row({ flask: OFF, battleElixir: ON, elixirs: [ON] });
    expect(summary([player("Ana", [one])]).noFlask).toBe(1);
    expect(summary([player("Ana", [row({ flask: OFF, battleElixir: ON, guardianElixir: ON })])]).noFlask).toBe(0);
    expect(summary([player("Ana", [one])], "classic").noFlask).toBe(0);
  });

  it("counts a raider once who went without on any of the kills", () => {
    const { noFlask, noFood } = summary([player("Ana", [row(), row({ food: OFF }), row({ food: OFF })])]);
    expect([noFlask, noFood]).toEqual([0, 1]);
  });

  it("leaves out a raider who wasn't in any of the pulls", () => {
    expect(summary([player("Ana", []), player("Bob", [row()])]).raiders.map((r) => r.name)).toEqual(["Bob"]);
  });
});
