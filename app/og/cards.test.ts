import { describe, expect, it } from "vitest";
import type { AwardWinner } from "@/lib/wcl-types";
import { awardNumber, awardRows, reportScore } from "./cards";

const winners = (n: number): AwardWinner[] =>
  Array.from({ length: n }, (_, i) => ({ name: `Raider${i}`, className: "Mage", sourceId: i }));
const number = (stat: string, shown = 1, extraWinnerCount = 0) =>
  awardNumber({ stat, winners: winners(shown), extraWinnerCount });

describe("awardNumber", () => {
  // One of every stat the awards engine writes.
  it.each([
    ["2:31 in", "2:31", "into the pull"],
    ["591 dps", "591", "DPS"],
    ["1.2K hps", "1.2K", "HPS"],
    ["56.5% active", "56.5%", "of the pull active"],
    ["87.2K taken", "87.2K", "damage taken"],
    ["2 deaths", "2", "deaths"],
    ["41% overheal", "41%", "overheal"],
    ["88% healing uptime", "88%", "healing uptime"],
    ["4 missing enchants", "4", "missing enchants"],
    ["0 deaths · 87.2K taken", "0", "deaths, 87.2K taken"],
    ["ilvl 110 · 899 dps", "899", "DPS, ilvl 110"],
  ])("%s is %s, %s", (stat, value, unit) => {
    expect(number(stat)).toEqual({ value, unit });
  });

  it("counts every raider when the stat has no number, not only those named", () => {
    expect(number("no flask", 3, 6)).toEqual({ value: "9", unit: "with no flask" });
    expect(number("no food buff")).toEqual({ value: "1", unit: "with no food buff" });
  });
});

describe("awardRows", () => {
  it.each([
    [3, [1, 1, 1]],
    [4, [2, 2]],
    [5, [2, 3]],
    [6, [3, 3]],
  ])("splits %i awards into rows, in order", (count, sizes) => {
    const awards = Array.from({ length: count }, (_, i) => i);
    const rows = awardRows(awards);
    expect(rows.map((row) => row.length)).toEqual(sizes);
    expect(rows.flat()).toEqual(awards);
  });
});

describe("reportScore", () => {
  const fight = (encounterID: number, kill: boolean) => ({ encounterID, kill }) as Parameters<typeof reportScore>[0]["fights"][number];

  it("counts a boss killed twice once", () => {
    expect(reportScore({ fights: [fight(1, true), fight(1, true), fight(2, false)] })).toBe("1 boss down, 1 wipe");
  });

  it("leaves out what there is none of", () => {
    expect(reportScore({ fights: [fight(1, true), fight(2, true)] })).toBe("2 bosses down");
    expect(reportScore({ fights: [] })).toBe("");
  });
});
