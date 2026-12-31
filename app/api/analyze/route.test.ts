// What an analysis costs. Everyone shares one Warcraft Logs quota, and most of
// an analysis is about the top players, not the raider who asked. Driven
// through the real handler, counting the queries that reach Warcraft Logs.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/wcl-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/wcl-client")>()),
  // The result cache is lib/api-utils.ts's business, and would hide the cost.
  getCached: async () => null,
  setCache,
  wclQuery: vi.fn(),
}));

const setCache = vi.hoisted(() => vi.fn(async () => {}));
const saved = vi.hoisted(() => new Map<string, unknown>());
vi.mock("next/cache", () => ({
  unstable_cache: (load: () => Promise<unknown>, keyParts: string[]) => async () => {
    const key = JSON.stringify(keyParts);
    if (!saved.has(key)) saved.set(key, await load());
    return saved.get(key);
  },
}));

import { wclQuery, WCLError } from "@/lib/wcl-client";
import { POST } from "./route";

const NOW = Date.UTC(2026, 11, 30, 12);
const HOUR = 60 * 60 * 1000;
const CODE = "RAIDNIGHT00001";
const RAIDERS = [
  { id: 1, name: "Arrow", type: "Hunter", spec: "BeastMastery" },
  { id: 2, name: "Quiver", type: "Hunter", spec: "BeastMastery" },
  { id: 3, name: "Frost", type: "Mage", spec: "Frost" },
];
const table = { data: { entries: [], auras: [] } };

/** Warcraft Logs, with one kill in the log. Returns the names of the queries it was asked. */
function warcraftLogs({ endedAgo, ranked = true }: { endedAgo: number; ranked?: boolean }) {
  const asked: string[] = [];
  vi.mocked(wclQuery).mockImplementation(async (query, variables = {}) => {
    const name = /query (\w+)/.exec(query)![1];
    asked.push(name);
    const fight = { id: 7, name: "Boss", encounterID: 100, kill: true, startTime: 0, endTime: 60_000 };
    if (name === "EncounterRankings") {
      const rankings = [1, 2, 3].map((n) => ({
        name: `Top${n}`, duration: 60_000, amount: 100, report: { code: `TOP${variables.className}${n}`, fightID: 1 },
      }));
      return { worldData: { encounter: { characterRankings: { page: 1, hasMorePages: false, count: 3, rankings } } } };
    }
    if (name === "ReportActors") {
      const actors = [1, 2, 3].map((n) => ({ id: n, name: `Top${n}`, type: "Player" }));
      return { reportData: { report: { masterData: { actors } } } };
    }
    const characters = RAIDERS.map((r) => ({ name: r.name, class: r.type, rankPercent: 80 }));
    return {
      reportData: {
        report: {
          title: "Raid night",
          endTime: NOW - endedAgo,
          zone: { id: 1, name: "Zone", expansion: { id: 1 } },
          masterData: { gameVersion: 2, actors: RAIDERS.map((r) => ({ ...r, type: "Player", subType: r.type })) },
          playerDetails: {
            data: { playerDetails: { dps: RAIDERS.map((r) => ({ ...r, icon: `${r.type}-${r.spec}`, specs: [r.spec] })) } },
          },
          rankings: { data: ranked ? [{ fightID: 7, partition: 1, roles: { dps: { characters } } }] : [] },
          damage: table, buffs: table, casts: table, combatantInfo: { data: [] },
          fights: [fight],
        },
      },
    };
  });
  return asked;
}

async function analyze(sourceId: number) {
  const res = await POST(new NextRequest("http://localhost/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ reportCode: CODE, fightId: 7, sourceId }),
  }));
  expect(res.status).toBe(200);
}

/** The queries asked while `run` ran. */
async function cost(asked: string[], run: () => Promise<void>) {
  asked.length = 0;
  await run();
  return [...asked];
}

beforeEach(() => {
  saved.clear();
  setCache.mockClear();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("what switching raiders asks Warcraft Logs", () => {
  it("fetches the top players once per spec and boss, not once per raider", async () => {
    const asked = warcraftLogs({ endedAgo: 100 * HOUR });
    expect(await cost(asked, () => analyze(1))).toHaveLength(10);
    expect(await cost(asked, () => analyze(2))).toEqual(["PlayerFullData"]);
    // Another spec has its own leaderboard: one query, then two for each of three top players.
    expect(await cost(asked, () => analyze(3))).toHaveLength(8);
    expect(await cost(asked, () => analyze(1))).toEqual([]);
  });

  it("keeps the top players while the log itself may still change", async () => {
    const asked = warcraftLogs({ endedAgo: 0 });
    await analyze(1);
    vi.setSystemTime(NOW + HOUR);
    expect((await cost(asked, () => analyze(1))).sort()).toEqual(["GetEncounterID", "PlayerFullData", "ReportMeta"]);
  });

  it("looks again for the percentile of a fresh kill that isn't ranked yet", async () => {
    const asked = warcraftLogs({ endedAgo: 24 * HOUR, ranked: false });
    await analyze(1);
    expect(await cost(asked, () => analyze(1))).toEqual(["PlayerFullData"]);
  });

  it("keeps a kill that isn't ranked yet open while Warcraft Logs refuses", async () => {
    warcraftLogs({ endedAgo: 0, ranked: false });
    await analyze(1);
    vi.mocked(wclQuery).mockRejectedValue(new WCLError("rate_limited"));
    vi.setSystemTime(NOW + 15 * 60_000);
    await analyze(1);
  });

  it("stops looking once a kill is too old to be ranked", async () => {
    const asked = warcraftLogs({ endedAgo: 100 * HOUR, ranked: false });
    await analyze(1);
    expect(await cost(asked, () => analyze(1))).toEqual([]);
  });
});

describe("an analysis whose top players Warcraft Logs refused", () => {
  /** Refuses `queryName` with `kind` and answers everything else. */
  function refuse(queryName: string, kind: "rate_limited" | "private") {
    const answer = vi.mocked(wclQuery).getMockImplementation()!;
    vi.mocked(wclQuery).mockImplementation(async (query, variables) => {
      if (query.includes(`query ${queryName}`)) throw new WCLError(kind);
      return answer(query, variables);
    });
  }

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    warcraftLogs({ endedAgo: 100 * HOUR });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is saved for the next visitor when it is whole", async () => {
    await analyze(1);
    expect(setCache).toHaveBeenCalledOnce();
  });

  it.each(["EncounterRankings", "ReportActors", "TopPlayerData"])("isn't saved when %s was refused", async (name) => {
    refuse(name, "rate_limited");
    await analyze(1);
    expect(setCache).not.toHaveBeenCalled();
  });

  it("is saved when a top player's log is private, because asking again won't change that", async () => {
    refuse("ReportActors", "private");
    await analyze(1);
    expect(setCache).toHaveBeenCalledOnce();
  });
});
