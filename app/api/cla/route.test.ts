// The gear audit asks Warcraft Logs for buffs twelve players at a time, so who
// it asks about decides what an audit costs. Driven through the real handler.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { WCLFight } from "@/lib/wcl-types";

vi.mock("@/lib/wcl-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/wcl-client")>()),
  wclQuery: vi.fn(),
}));

// Next's cache only exists inside Next. Nothing here depends on what it keeps.
vi.mock("next/cache", () => ({ unstable_cache: (load: () => Promise<unknown>) => load }));

import { wclQuery } from "@/lib/wcl-client";
import { REPORT_META_QUERY } from "@/lib/wcl-queries";
import { POST } from "./route";

const LISTED = Array.from({ length: 500 }, (_, i) => i + 1);

/** Audits the given pulls and returns the player ids asked about in each. */
async function askedAbout(code: string, pulls: Record<number, WCLFight["friendlyPlayers"]>) {
  const fights = Object.entries(pulls).map(([id, friendlyPlayers]) => ({
    id: Number(id), name: "Boss", encounterID: 100, startTime: 0, endTime: 1000, friendlyPlayers,
  }));
  const asked: Record<number, number[][]> = {};
  vi.mocked(wclQuery).mockImplementation(async (query, variables) => {
    if (query === REPORT_META_QUERY) {
      const actors = LISTED.map((id) => ({ id, name: `P${id}`, type: "Player", subType: "Mage" }));
      return { reportData: { report: { fights, masterData: { actors } } } };
    }
    const ids = [...query.matchAll(/buffs_(\d+):/g)].map((m) => Number(m[1]));
    if (ids.length > 0) (asked[(variables!.fightIDs as number[])[0]] ??= []).push(ids);
    return { reportData: { report: {} } };
  });

  const res = await POST(new NextRequest("http://localhost/api/cla", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ reportCode: code, fightIds: fights.map((f) => f.id) }),
  }));
  expect(res.status).toBe(200);
  return asked;
}

describe("who the gear audit looks up", () => {
  beforeEach(() => {
    vi.mocked(wclQuery).mockReset();
  });

  it("asks about the raiders in each pull, not everyone the log names", async () => {
    const raid = LISTED.slice(100, 125);
    const asked = await askedAbout("AUDITCODE00001", { 1: raid, 2: raid.slice(0, 10) });

    expect(asked[1]).toHaveLength(3);
    expect(asked[1].flat()).toEqual(raid);
    expect(asked[2].flat()).toEqual(raid.slice(0, 10));
  });

  it("asks about everyone when Warcraft Logs doesn't say who took part", async () => {
    const asked = await askedAbout("AUDITCODE00002", { 1: null });

    expect(asked[1].flat()).toEqual(LISTED);
  });
});
