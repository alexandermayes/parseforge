import { describe, it, expect } from "vitest";
import {
  buildLogsUrl,
  detectGameVersion,
  FOREVER_RAIDS,
  GAME_VERSIONS,
  getGameVersion,
  reportGameVersion,
  toWowheadDomain,
} from "./game-versions";

describe("detectGameVersion", () => {
  it("recognizes a WoW Forever raid report by its expansion", () => {
    expect(detectGameVersion({ expansionId: 3001, gameVersion: 7, zoneName: "Hyjal Summit" })).toBe(
      "forever",
    );
  });

  it("recognizes a WoW Forever dungeon report, which has no zone at all", () => {
    expect(reportGameVersion({ zone: null, masterData: { gameVersion: 7 } })).toBe("forever");
  });

  it("keeps TBC's Hyjal Summit and Classic's Onyxia apart from Forever's", () => {
    expect(detectGameVersion({ expansionId: 1001, zoneName: "Hyjal Summit" })).toBe("tbc");
    expect(detectGameVersion({ expansionId: 1000, zoneName: "Onyxia" })).toBe("classic");
    expect(detectGameVersion({ zoneName: "Hyjal Summit" })).toBe("tbc");
  });

  it.each([
    [1000, "classic"],
    [1001, "tbc"],
    [1002, "wrath"],
    [1003, "cata"],
    [1004, "mists"],
  ])("maps expansion %i to %s", (expansionId, version) => {
    expect(detectGameVersion({ expansionId })).toBe(version);
  });

  it("falls back to the zone name, then to Classic", () => {
    expect(detectGameVersion({ zoneName: "Icecrown Citadel" })).toBe("wrath");
    expect(detectGameVersion({ zoneName: "Somewhere new" })).toBe("classic");
    expect(detectGameVersion({})).toBe("classic");
  });
});

describe("outbound links", () => {
  it("sends each game's reports to the Warcraft Logs site that hosts them", () => {
    expect(buildLogsUrl("forever", "ABC1234567", 5, 12)).toBe(
      "https://forever.warcraftlogs.com/reports/ABC1234567#fight=5&source=12",
    );
    expect(buildLogsUrl("tbc", "ABC1234567")).toBe(
      "https://classic.warcraftlogs.com/reports/ABC1234567",
    );
  });

  it("uses Wowhead's own names for the games", () => {
    expect(toWowheadDomain("forever")).toBe("forever");
    expect(toWowheadDomain("wrath")).toBe("wotlk");
    expect(toWowheadDomain("mists")).toBe("mop-classic");
  });
});

describe("registry", () => {
  it("keys every entry by its own id", () => {
    for (const [key, version] of Object.entries(GAME_VERSIONS)) expect(version.id).toBe(key);
  });

  it("reads an unknown version as Classic rather than throwing", () => {
    expect(getGameVersion("not-a-game").id).toBe("classic");
    expect(getGameVersion("toString").id).toBe("classic");
  });

  it("lists every Forever raid boss once", () => {
    const ids = FOREVER_RAIDS.flatMap((raid) => raid.bosses.map((boss) => boss.encounterId));
    expect(new Set(ids).size).toBe(ids.length);
    expect(FOREVER_RAIDS.map((raid) => [raid.name, raid.size, raid.bosses.length])).toEqual([
      ["Onyxia's Lair", 40, 1],
      ["Hyjal Summit", 20, 13],
      ["The Barrow Deeps", 10, 9],
    ]);
  });
});
