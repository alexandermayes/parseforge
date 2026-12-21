import { describe, expect, it } from "vitest";
import { describeRaid } from "./report-recap";

type Fight = Parameters<typeof describeRaid>[0]["fights"][number];

let id = 0;
/** Pulls of one boss: a number is a wipe at that percentage, "kill" is a kill. */
function boss(name: string, tries: Array<number | "kill">, seconds = 200): Fight[] {
  return tries.map((t) => ({
    id: ++id,
    name,
    encounterID: 1,
    kill: t === "kill",
    difficulty: 3,
    bossPercentage: t === "kill" ? 0 : t,
    duration: seconds * 1000,
  }));
}

const roster = (counts: Record<string, number>) =>
  Object.entries(counts).flatMap(([type, n]) => Array.from({ length: n }, () => ({ type })));

const words = (fights: Fight[], players = roster({ Warrior: 1 })) => describeRaid({ fights, players }).bosses.join(" ");

describe("a raid in words", () => {
  // Real nights, from public logs. The figures are theirs.
  it("names the kills that took more than one pull, and what stayed up", () => {
    const fights = [
      ...boss("Hydross the Unstable", [15.13, 66.9, "kill"]),
      ...boss("The Lurker Below", [26.1, 7.21, "kill"]),
      ...boss("Morogrim Tidewalker", [81.4, 80.6, 100, 37.91]),
    ];
    expect(words(fights)).toBe(
      "2 of 3 bosses went down. Hydross the Unstable and The Lurker Below took 3 pulls each. " +
        "Morogrim Tidewalker didn't go down in 4 pulls; the closest try got it to 37.9%. " +
        "Wipes took 27m of the 33m in combat.",
    );
  });

  it("says a clean clear in one line, with the longest and quickest kills", () => {
    const fights = [
      ...boss("Hydross the Unstable", ["kill"], 117),
      ...boss("Lady Vashj", ["kill"], 443),
      ...boss("High Astromancer Solarian", ["kill"], 108),
    ];
    expect(words(fights)).toBe(
      "All 3 bosses went down on the first pull. The longest kill was Lady Vashj at 7:23, " +
        "and the quickest High Astromancer Solarian at 1:48.",
    );
  });

  it("puts the hardest kill first and groups the rest by how many pulls they took", () => {
    const fights = [
      ...boss("Hydross the Unstable", ["kill"]),
      ...boss("Leotheras the Blind", [9.18, 30, "kill"]),
      ...boss("Fathom-Lord Karathress", [41.74, "kill"]),
      ...boss("Kael'thas Sunstrider", [41.35, "kill"]),
    ];
    expect(words(fights)).toContain(
      "All 4 bosses went down, one of them on the first pull. Leotheras the Blind took 3 pulls; its closest wipe was at 9.2%. " +
        "Fathom-Lord Karathress and Kael'thas Sunstrider took 2 each.",
    );
  });

  it("never rounds a near kill down to 0%", () => {
    const fights = [...boss("Al'ar", ["kill"]), ...boss("Kael'thas Sunstrider", [20, 0.01, 5, "kill"])];
    expect(words(fights)).toContain("Kael'thas Sunstrider took 4 pulls; its closest wipe was under 0.1%.");
  });

  it("joins three different pull counts with one and", () => {
    const fights = [
      ...boss("Hydross the Unstable", [40, 30, 20, "kill"]),
      ...boss("The Lurker Below", [50, 40, "kill"]),
      ...boss("Al'ar", [60, "kill"]),
      ...boss("Lady Vashj", [40, 30, 20, 10, "kill"]),
    ];
    expect(words(fights)).toContain("Hydross the Unstable took 4, The Lurker Below took 3, and Al'ar took 2.");
  });

  it("leaves out a wipe the log gives no percentage for", () => {
    const fights = [...boss("Al'ar", ["kill"]), ...boss("Void Reaver", [0, 0, "kill"])];
    expect(words(fights)).toContain("Void Reaver took 3 pulls.");
    expect(words(fights)).not.toContain("%");
  });

  it("names the closest boss when a whole night went without a kill", () => {
    const fights = [...boss("A", [40]), ...boss("B", [12.5, 30]), ...boss("C", [60])];
    expect(words(fights)).toBe("None of the 3 bosses went down. The closest was B, down to 12.5%.");
  });

  it("talks about a single boss without counting it", () => {
    expect(words(boss("Lady Vashj", ["kill"], 443))).toBe("Lady Vashj went down on the first pull, in 7:23.");
    expect(words(boss("Lady Vashj", [15.22]))).toBe("Lady Vashj got one pull, a wipe at 15.2%.");
    expect(words(boss("Archimonde", [67.39, "kill"]))).toBe("Archimonde took 2 pulls, after a wipe at 67.4%.");
  });

  it("counts only the first kill, so a farmed boss isn't a hard one", () => {
    const fights = [...boss("Al'ar", ["kill", "kill"]), ...boss("Void Reaver", ["kill"])];
    expect(words(fights)).toBe("Both bosses went down on the first pull.");
  });

  it("lists the roster by class, spelled the way players write it", () => {
    const { roster: line } = describeRaid({
      fights: boss("Al'ar", ["kill"]),
      players: roster({ Rogue: 1, Paladin: 5, DeathKnight: 3, Unknown: 1 }),
    });
    expect(line).toBe("10 raiders came: 5 Paladins, 3 Death Knights, 1 Rogue and 1 the log doesn't name a class for.");
  });

  it("says nothing about dungeon runs, which are logged under the dungeon's name", () => {
    const fights = boss("Temple of Sethraliss", ["kill"]).map((f) => ({ ...f, difficulty: 10 }));
    expect(describeRaid({ fights, players: roster({ Warrior: 5 }) })).toEqual({ bosses: [], roster: null });
  });

  it("says nothing for a log with no boss pulls", () => {
    expect(describeRaid({ fights: [], players: roster({ Warrior: 2 }) })).toEqual({ bosses: [], roster: null });
  });
});
