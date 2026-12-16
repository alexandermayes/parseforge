import { describe, it, expect } from "vitest";
import { findRankPercent, flattenPlayerDetails, playerRole } from "./wcl-helpers";
import type { WCLPlayerDetails } from "./wcl-types";

const details = (id: number, type: string, spec: string) =>
  ({ id, name: `P${id}`, type, icon: `${type}-${spec}`, specs: [{ spec, count: 1 }] }) as unknown as WCLPlayerDetails;

describe("flattenPlayerDetails", () => {
  it("keeps the role Warcraft Logs gave each player, and lists a role-swapper once", () => {
    const players = flattenPlayerDetails({
      data: {
        playerDetails: {
          tanks: [details(1, "Warrior", "Fury")],
          healers: [details(2, "Priest", "Holy")],
          dps: [details(1, "Warrior", "Fury"), details(3, "Warrior", "Fury")],
        },
      },
    });
    expect(players.map((p) => [p.id, playerRole(p)])).toEqual([
      [1, "Tank"],
      [2, "Healer"],
      [3, "Physical"],
    ]);
  });

  it("is empty when the log has no player details", () => {
    expect(flattenPlayerDetails(undefined)).toEqual([]);
  });
});

describe("findRankPercent", () => {
  const rankings = {
    data: [
      {
        fightID: 5,
        roles: {
          tanks: { characters: [{ name: "Aldric", class: "Warrior", rankPercent: 41.2 }] },
          dps: {
            characters: [
              { name: "Bree", class: "Mage", rankPercent: 97.8 },
              { name: "Cato", class: "Rogue", rankPercent: null },
            ],
          },
        },
      },
    ],
  };

  it("finds the player in any role group of the right fight", () => {
    expect(findRankPercent(rankings, 5, { name: "Bree", className: "Mage" })).toBe(97.8);
    expect(findRankPercent(rankings, 5, { name: "Aldric", className: "Warrior" })).toBe(41.2);
  });

  it("is null for another fight, an unranked parse, or a namesake of another class", () => {
    expect(findRankPercent(rankings, 6, { name: "Bree", className: "Mage" })).toBeNull();
    expect(findRankPercent(rankings, 5, { name: "Cato", className: "Rogue" })).toBeNull();
    expect(findRankPercent(rankings, 5, { name: "Bree", className: "Druid" })).toBeNull();
    expect(findRankPercent(undefined, 5, { name: "Bree", className: "Mage" })).toBeNull();
  });
});
