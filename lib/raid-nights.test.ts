import { describe, expect, it } from "vitest";
import guildFixture from "./__fixtures__/rankings-guild.json";
import {
  NIGHT_GAP_MS,
  bossOutcome,
  formatLength,
  groupRaidNights,
  listableReports,
  logFacts,
  toGuildLog,
  type GuildLog,
  type RawFight,
  type RawReport,
} from "./raid-nights";

const HOUR = 60 * 60 * 1000;

function fight(id: number, encounterID: number, name: string, kill: boolean, bossPercentage = 0): RawFight {
  return { id, encounterID, name, kill, bossPercentage, startTime: id * 1000, endTime: id * 1000 + 500 };
}

function report(code: string, startTime: number, fights: RawFight[] = [], extra: Partial<RawReport> = {}): RawReport {
  return {
    code,
    title: "SSC / TK",
    startTime,
    endTime: startTime + 3 * HOUR,
    visibility: "public",
    owner: { name: "Logger" },
    zone: { id: 1056, name: "SSC / TK", expansion: { id: 1001 } },
    fights,
    ...extra,
  };
}

describe("toGuildLog", () => {
  it("counts bosses in pull order, with the closest wipe until the kill", () => {
    const log = toGuildLog(
      report("AAAAAAAAAAAAAAAA", 0, [
        fight(1, 0, "Trash", false),
        fight(2, 623, "Hydross the Unstable", false, 41.2),
        fight(3, 623, "Hydross the Unstable", false, 12.5),
        fight(4, 624, "The Lurker Below", true),
        fight(5, 625, "Leotheras the Blind", false, 63),
        fight(6, 625, "Leotheras the Blind", false, 0),
        fight(7, 623, "Hydross the Unstable", true),
      ]),
      "classic",
    );
    expect(log.pulls).toBe(6);
    expect(log.kills).toBe(2);
    expect(log.gameVersion).toBe("tbc");
    expect(log.bosses).toEqual([
      { encounterID: 623, name: "Hydross the Unstable", kill: true, pulls: 3, bestPercent: null },
      { encounterID: 624, name: "The Lurker Below", kill: true, pulls: 1, bestPercent: null },
      { encounterID: 625, name: "Leotheras the Blind", kill: false, pulls: 2, bestPercent: 63 },
    ]);
  });

  it("copes with a log that has no raid and no fights", () => {
    const log = toGuildLog(report("BBBBBBBBBBBBBBBB", 0, [], { zone: null, fights: null, owner: null }), "classic");
    expect(log).toMatchObject({ zone: null, pulls: 0, kills: 0, bosses: [], owner: "Unknown", gameVersion: "classic" });
  });

  it("calls every log on the Forever site a Forever log", () => {
    expect(toGuildLog(report("CCCCCCCCCCCCCCCC", 0, [], { zone: null }), "forever").gameVersion).toBe("forever");
  });
});

describe("groupRaidNights", () => {
  it("puts logs that start within hours of each other on one night, busiest first", () => {
    const night1 = 10 * 24 * HOUR;
    const night2 = night1 + 2 * 24 * HOUR;
    const logs = [
      toGuildLog(report("night1Quiet00000", night1 + 10 * 60_000, [fight(1, 623, "Hydross the Unstable", true)]), "classic"),
      toGuildLog(
        report("night1Busy000000", night1, [
          fight(1, 623, "Hydross the Unstable", false, 20),
          fight(2, 623, "Hydross the Unstable", true),
        ]),
        "classic",
      ),
      toGuildLog(report("night2Only000000", night2), "classic"),
    ];
    const nights = groupRaidNights(logs);
    expect(nights.map((n) => n.main.code)).toEqual(["night2Only000000", "night1Busy000000"]);
    expect(nights[1].others.map((l) => l.code)).toEqual(["night1Quiet00000"]);
    expect(nights[1].startTime).toBe(night1);
    expect(nights[1].endTime).toBe(night1 + 10 * 60_000 + 3 * HOUR);
  });

  it("keeps a raid past midnight together and splits logs further apart", () => {
    const start = 0;
    const logs = [report("lateStart0000000", start + NIGHT_GAP_MS), report("early00000000000", start)].map((r) =>
      toGuildLog(r, "classic"),
    );
    expect(groupRaidNights(logs)).toHaveLength(1);
    const apart = [report("lateStart0000000", start + NIGHT_GAP_MS + 1), report("early00000000000", start)].map((r) =>
      toGuildLog(r, "classic"),
    );
    expect(groupRaidNights(apart)).toHaveLength(2);
  });

  it("groups a real guild's recorded logs into fewer nights than logs", () => {
    const raw = guildFixture.reports as RawReport[];
    const nights = groupRaidNights(listableReports(raw).map((r) => toGuildLog(r, "classic")));
    const logs = nights.reduce((sum, n) => sum + 1 + n.others.length, 0);
    expect(logs).toBe(raw.length);
    expect(nights.length).toBeLessThan(raw.length);
    expect(nights.every((n, i) => i === 0 || nights[i - 1].startTime > n.startTime)).toBe(true);
  });
});

describe("listableReports", () => {
  it("keeps only public logs, and never an anonymous one", () => {
    const kept = listableReports([
      report("publicLog0000000", 0),
      report("unlistedLog00000", 0, [], { visibility: "unlisted" }),
      report("privateLog000000", 0, [], { visibility: "private" }),
      report("a:anonLog00000000", 0),
    ]);
    expect(kept.map((r) => r.code)).toEqual(["publicLog0000000"]);
  });
});

describe("in words", () => {
  const log = (over: Partial<GuildLog>): GuildLog => ({
    code: "x",
    title: "SSC",
    zone: "SSC / TK",
    gameVersion: "tbc",
    startTime: 0,
    endTime: 3 * 3_600_000 + 12 * 60_000,
    owner: "",
    pulls: 11,
    kills: 7,
    bosses: [],
    ...over,
  });

  it("writes a length as a raider would", () => {
    expect(formatLength(45 * 60_000)).toBe("45m");
    expect(formatLength(3 * 3_600_000)).toBe("3h");
    expect(formatLength(3 * 3_600_000 + 12 * 60_000)).toBe("3h 12m");
    expect(formatLength(-5)).toBe("0m");
  });

  it("counts kills and wipes, and says when a log had no bosses at all", () => {
    expect(logFacts(log({}))).toBe("7 kills · 4 wipes · 3h 12m");
    expect(logFacts(log({ pulls: 1, kills: 1 }))).toBe("1 kill · 3h 12m");
    expect(logFacts(log({ pulls: 6, kills: 0 }))).toBe("No kills · 6 wipes · 3h 12m");
    expect(logFacts(log({ pulls: 0, kills: 0 }))).toBe("No boss pulls · 3h 12m");
  });

  it("gives each boss its outcome", () => {
    const boss = { encounterID: 1, name: "Hydross the Unstable" };
    expect(bossOutcome({ ...boss, kill: true, pulls: 1, bestPercent: null })).toBe("Kill");
    expect(bossOutcome({ ...boss, kill: true, pulls: 3, bestPercent: 12 })).toBe("Kill · 3 pulls");
    expect(bossOutcome({ ...boss, kill: false, pulls: 4, bestPercent: 12.46 })).toBe("Best wipe 12.5% · 4 pulls");
    expect(bossOutcome({ ...boss, kill: false, pulls: 1, bestPercent: 38.4 })).toBe("Wipe at 38.4%");
    expect(bossOutcome({ ...boss, kill: false, pulls: 2, bestPercent: null })).toBe("2 wipes");
  });
});
