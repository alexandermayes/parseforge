// One request should cover a whole night, and a log too long for one page must
// never come back as a smaller count. Driven through the real handler.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/wcl-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/wcl-client")>()),
  // The result cache is lib/api-utils.ts's business, and would hide the cost.
  getCached: async () => null,
  setCache: async () => {},
  wclQuery: vi.fn(),
}));
vi.mock("@/lib/report-meta", () => ({ loadReport: async () => ({ settled: true }) }));

const saved = vi.hoisted(() => new Map<string, unknown>());
vi.mock("next/cache", () => ({
  unstable_cache: (load: () => Promise<unknown>, keyParts: string[]) => async () => {
    const key = JSON.stringify(keyParts);
    if (!saved.has(key)) saved.set(key, await load());
    return saved.get(key);
  },
}));

import { MAX_PREP_PULLS } from "@/lib/constants";
import type { RaidPrepResult } from "@/lib/raid-prep";
import { wclQuery } from "@/lib/wcl-client";
import { RAID_PREP_PAGE_QUERY, RAID_PREP_QUERY } from "@/lib/wcl-queries";
import { POST } from "./route";

const bare = (fight: number) => ({ timestamp: fight, type: "combatantinfo", sourceID: 1, fight, auras: [], gear: [] });

function firstPage(fights: { id: number; encounterID: number }[], data: unknown[], nextPageTimestamp: number | null) {
  const dps = [{ id: 1, name: "Samkin", type: "Hunter", icon: "Hunter-BeastMastery", specs: ["BeastMastery"] }];
  return {
    reportData: {
      report: {
        zone: { id: 1, name: "SSC / TK", expansion: { id: 1001 } },
        playerDetails: { data: { playerDetails: { dps } } },
        fights,
        combatantInfo: { data, nextPageTimestamp },
      },
    },
  };
}

const nextPage = (data: unknown[], nextPageTimestamp: number | null) => ({
  reportData: { report: { combatantInfo: { data, nextPageTimestamp } } },
});

const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/raid-prep", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

describe("/api/raid-prep", () => {
  beforeEach(() => {
    vi.mocked(wclQuery).mockReset();
    saved.clear();
  });

  it("covers every pull with one request, and leaves out fights that aren't bosses", async () => {
    const fights = [
      { id: 1, encounterID: 100 },
      { id: 2, encounterID: 0 },
      { id: 3, encounterID: 100 },
    ];
    vi.mocked(wclQuery).mockResolvedValueOnce(firstPage(fights, [bare(1), bare(2), bare(3)], null));

    const res = await post({ reportCode: "PREPCODE000001", fightIds: [3, 1, 2, 3] });
    const body: RaidPrepResult = await res.json();

    expect(wclQuery).toHaveBeenCalledTimes(1);
    expect(wclQuery).toHaveBeenCalledWith(RAID_PREP_QUERY, { code: "PREPCODE000001", fightIDs: [1, 2, 3] });
    expect(body.pulls).toBe(2);
    expect(body.raiders[0]).toMatchObject({ name: "Samkin", pulls: 2, missed: { flask: 2, food: 2 } });
  });

  it("follows every page of a long log", async () => {
    const fights = [1, 2, 3].map((id) => ({ id, encounterID: 100 }));
    vi.mocked(wclQuery)
      .mockResolvedValueOnce(firstPage(fights, [bare(1)], 500))
      .mockResolvedValueOnce(nextPage([bare(2)], 900))
      .mockResolvedValueOnce(nextPage([bare(3)], null));

    const body: RaidPrepResult = await (await post({ reportCode: "PREPCODE000002", fightIds: [1, 2, 3] })).json();

    expect(vi.mocked(wclQuery).mock.calls.slice(1).map(([query, v]) => [query, v!.startTime])).toEqual([
      [RAID_PREP_PAGE_QUERY, 500],
      [RAID_PREP_PAGE_QUERY, 900],
    ]);
    expect(body.raiders[0].pulls).toBe(3);
  });

  it("asks once about a finished log, however many people check it", async () => {
    const fights = [1, 2].map((id) => ({ id, encounterID: 100 }));
    vi.mocked(wclQuery)
      .mockResolvedValueOnce(firstPage(fights, [bare(1)], 500))
      .mockResolvedValueOnce(nextPage([bare(2)], null));

    const check = async () => (await post({ reportCode: "PREPCODE000006", fightIds: [1, 2] })).json();
    expect(await check()).toEqual(await check());
    expect(wclQuery).toHaveBeenCalledTimes(2);
  });

  it("fails rather than count part of a log that never stops paging", async () => {
    let at = 0;
    vi.mocked(wclQuery).mockImplementation(async (query) =>
      query === RAID_PREP_QUERY ? firstPage([{ id: 1, encounterID: 100 }], [bare(1)], ++at) : nextPage([], ++at),
    );
    expect((await post({ reportCode: "PREPCODE000003", fightIds: [1] })).status).toBe(502);
  });

  it("answers 404 when none of the fights is a boss pull", async () => {
    vi.mocked(wclQuery).mockResolvedValueOnce(firstPage([{ id: 2, encounterID: 0 }], [bare(2)], null));
    expect((await post({ reportCode: "PREPCODE000004", fightIds: [2] })).status).toBe(404);
  });

  it.each([
    ["a report code that isn't one", { reportCode: "nope!", fightIds: [1] }],
    ["pulls that aren't a list", { reportCode: "PREPCODE000005", fightIds: "1,2" }],
    ["no pulls", { reportCode: "PREPCODE000005", fightIds: [] }],
    ["a pull that isn't a number", { reportCode: "PREPCODE000005", fightIds: [1, "2"] }],
    [
      "too many pulls",
      { reportCode: "PREPCODE000005", fightIds: Array.from({ length: MAX_PREP_PULLS + 1 }, (_, i) => i + 1) },
    ],
  ])("refuses %s before asking Warcraft Logs", async (_, body) => {
    expect((await post(body)).status).toBe(400);
    expect(wclQuery).not.toHaveBeenCalled();
  });
});
