import { beforeEach, describe, expect, it, vi } from "vitest";

// Warcraft Logs, the cache and the point budget are all stand-ins here: these
// tests are about which site is asked, what counts as "no such guild", and
// what reaches the page. The real schema is only checked against the live API.
const { wcl, cache, budget } = vi.hoisted(() => {
  class WCLError extends Error {
    constructor(
      public kind: string,
      detail?: string,
    ) {
      super(detail ?? kind);
    }
  }
  return {
    wcl: { wclQuery: vi.fn(), WCLError },
    cache: { store: new Map<string, unknown>(), cacheGet: vi.fn(), cacheSet: vi.fn() },
    budget: { hasBudget: vi.fn(), recordRateLimit: vi.fn() },
  };
});

vi.mock("./wcl-client", () => ({ wclQuery: wcl.wclQuery, WCLError: wcl.WCLError }));
vi.mock("./kv-cache", () => ({ cacheGet: cache.cacheGet, cacheSet: cache.cacheSet }));
vi.mock("./observability", () => ({ logEvent: vi.fn() }));
vi.mock("./rankings/budget", () => budget);

import { findGuild, findReportGuild, getGuildPage, GUILD_LOOKUP_QUERY } from "./guild";
import type { GuildRef } from "./guild-links";

const SAGE: GuildRef = { region: "us", server: "dreamscythe", name: "Sage" };
const RAW_SAGE = { id: 816114, name: "Sage", server: { name: "Dreamscythe", slug: "dreamscythe", region: { compactName: "US" } } };
const CLASSIC = "https://classic.warcraftlogs.com/api/v2/client";
const FOREVER = "https://forever.warcraftlogs.com/api/v2/client";

const found = (guild: unknown) => ({ guildData: { guild } });

beforeEach(() => {
  vi.clearAllMocks();
  cache.store.clear();
  cache.cacheGet.mockImplementation(async (key: string) => cache.store.get(key) ?? null);
  cache.cacheSet.mockImplementation(async (key: string, value: unknown) => void cache.store.set(key, value));
  budget.hasBudget.mockResolvedValue({ ok: true, reason: "ok" });
});

describe("findGuild", () => {
  it("asks the Classic site first, by slug and an upper-case region", async () => {
    wcl.wclQuery.mockResolvedValueOnce(found(RAW_SAGE));
    const guild = await findGuild(SAGE);
    expect(guild).toMatchObject({ id: 816114, serverName: "Dreamscythe", region: "us", site: "classic" });
    expect(wcl.wclQuery).toHaveBeenCalledTimes(1);
    expect(wcl.wclQuery).toHaveBeenCalledWith(
      GUILD_LOOKUP_QUERY,
      { name: "Sage", serverSlug: "dreamscythe", serverRegion: "US" },
      CLASSIC,
    );
  });

  it("tries Forever when Classic has no such guild", async () => {
    wcl.wclQuery.mockResolvedValueOnce(found(null)).mockResolvedValueOnce(found(RAW_SAGE));
    expect(await findGuild(SAGE)).toMatchObject({ site: "forever" });
    expect(wcl.wclQuery.mock.calls.map((call) => call[2])).toEqual([CLASSIC, FOREVER]);
  });

  it("asks a guild's own site first when the link names it", async () => {
    wcl.wclQuery.mockResolvedValueOnce(found(RAW_SAGE));
    await findGuild(SAGE, "forever");
    expect(wcl.wclQuery.mock.calls[0][2]).toBe(FOREVER);
  });

  it("counts a failing second site as not having the guild", async () => {
    wcl.wclQuery.mockResolvedValueOnce(found(null)).mockRejectedValueOnce(new wcl.WCLError("upstream", "404"));
    expect(await findGuild(SAGE)).toBeNull();
  });

  it("takes a site's 'no such guild' error as not having it", async () => {
    wcl.wclQuery.mockRejectedValueOnce(new wcl.WCLError("not_found", "GraphQL: That guild does not exist"));
    wcl.wclQuery.mockResolvedValueOnce(found(null));
    expect(await findGuild(SAGE)).toBeNull();
    expect(wcl.wclQuery).toHaveBeenCalledTimes(2);
  });

  it("moves on from a site with no API, even when it was asked first", async () => {
    wcl.wclQuery
      .mockRejectedValueOnce(new wcl.WCLError("upstream", "HTTP 404: Not Found"))
      .mockResolvedValueOnce(found(RAW_SAGE));
    expect(await findGuild(SAGE, "forever")).toMatchObject({ site: "classic" });
    expect(wcl.wclQuery.mock.calls.map((call) => call[2])).toEqual([FOREVER, CLASSIC]);
  });

  it("still reports a failing first site, and a rate limit from any site", async () => {
    wcl.wclQuery.mockRejectedValueOnce(new wcl.WCLError("upstream"));
    await expect(findGuild(SAGE)).rejects.toMatchObject({ kind: "upstream" });

    wcl.wclQuery.mockResolvedValueOnce(found(null)).mockRejectedValueOnce(new wcl.WCLError("rate_limited"));
    await expect(findGuild({ ...SAGE, name: "Other" })).rejects.toMatchObject({ kind: "rate_limited" });
  });

  it("remembers a missing guild, so a second look costs nothing", async () => {
    wcl.wclQuery.mockResolvedValue(found(null));
    expect(await findGuild(SAGE)).toBeNull();
    expect(await findGuild(SAGE)).toBeNull();
    expect(wcl.wclQuery).toHaveBeenCalledTimes(2); // both sites, once
    expect(cache.cacheSet).toHaveBeenCalledWith(expect.stringContaining("find"), { guild: null }, 15 * 60 * 1000);
  });

  it("waits while the point budget is nearly spent", async () => {
    budget.hasBudget.mockResolvedValue({ ok: false, reason: "at-gate", spentFraction: 0.95 });
    await expect(findGuild(SAGE)).rejects.toMatchObject({ kind: "rate_limited" });
    expect(wcl.wclQuery).not.toHaveBeenCalled();
  });

  it("goes ahead when nothing has recorded a budget yet", async () => {
    budget.hasBudget.mockResolvedValue({ ok: false, reason: "unknown" });
    wcl.wclQuery.mockResolvedValueOnce(found(RAW_SAGE));
    expect(await findGuild(SAGE)).not.toBeNull();
  });
});

describe("getGuildPage", () => {
  const report = (code: string, startTime: number, over: Record<string, unknown> = {}) => ({
    code,
    title: "SSC",
    startTime,
    endTime: startTime + 3_600_000,
    visibility: "public",
    owner: { name: "Logger" },
    zone: { id: 1010, name: "SSC / TK", expansion: { id: 1001 } },
    fights: [{ id: 1, encounterID: 623, name: "Hydross the Unstable", kill: true, bossPercentage: 0, startTime: 0, endTime: 1 }],
    ...over,
  });

  it("lists only public logs, grouped into nights, and records the budget", async () => {
    const rateLimitData = { limitPerHour: 18000, pointsSpentThisHour: 20, pointsResetIn: 3000 };
    wcl.wclQuery.mockResolvedValue({ reportData: { reports: { data: [] } } });
    wcl.wclQuery.mockResolvedValueOnce(found(RAW_SAGE)).mockResolvedValueOnce({
      reportData: {
        reports: {
          data: [
            report("aaaaaaaaaaaaaaaa", 2_000_000_000_000),
            report("bbbbbbbbbbbbbbbb", 2_000_000_600_000),
            report("cccccccccccccccc", 1_999_000_000_000, { visibility: "private" }),
            report("dddddddddddddddd", 1_999_400_000_000, { visibility: "unlisted" }),
          ],
        },
      },
      rateLimitData,
    });

    const page = await getGuildPage(SAGE);
    expect(page?.logsUrl).toBe("https://classic.warcraftlogs.com/guild/id/816114");
    expect(page?.nights).toHaveLength(1);
    expect([page?.nights[0].main.code, ...(page?.nights[0].others ?? []).map((l) => l.code)].sort()).toEqual([
      "aaaaaaaaaaaaaaaa",
      "bbbbbbbbbbbbbbbb",
    ]);
    expect(wcl.wclQuery.mock.calls[1][2]).toBe(CLASSIC);
    expect(budget.recordRateLimit).toHaveBeenCalledWith(rateLimitData);
  });

  const logsPage = (codes: string[], pointsSpentThisHour = 0) => ({
    reportData: { reports: { data: codes.map((code, i) => report(code, 2_000_000_000_000 - i * 86_400_000)) } },
    rateLimitData: { limitPerHour: 18000, pointsSpentThisHour, pointsResetIn: 3000 },
  });

  it("asks for the last 20 logs in small pages, all at once", async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    wcl.wclQuery.mockResolvedValueOnce(found(RAW_SAGE)).mockImplementation(async () => {
      await gate;
      return logsPage([]);
    });

    const page = getGuildPage(SAGE);
    // Every page is asked for before the first one answers.
    await vi.waitFor(() => expect(wcl.wclQuery).toHaveBeenCalledTimes(5));
    release();
    await page;

    const asked = wcl.wclQuery.mock.calls.slice(1).map((call) => call[1]);
    expect(asked.map((v) => v.page)).toEqual([1, 2, 3, 4]);
    expect(asked.reduce((sum, v) => sum + v.limit, 0)).toBe(20);
    expect(wcl.wclQuery).toHaveBeenCalledTimes(5);
  });

  it("lists a log once when a new upload pushes it onto the next page", async () => {
    wcl.wclQuery
      .mockResolvedValue(logsPage([]))
      .mockResolvedValueOnce(found(RAW_SAGE))
      .mockResolvedValueOnce(logsPage(["aaaaaaaaaaaaaaaa"]))
      .mockResolvedValueOnce(logsPage(["aaaaaaaaaaaaaaaa"]));
    const page = await getGuildPage(SAGE);
    expect(page?.nights).toHaveLength(1);
    expect(page?.nights[0].others).toEqual([]);
  });

  it("records the most points any page saw spent, whichever answers last", async () => {
    wcl.wclQuery
      .mockResolvedValue(logsPage([], 40))
      .mockResolvedValueOnce(found(RAW_SAGE))
      .mockResolvedValueOnce(logsPage([], 55));
    await getGuildPage(SAGE);
    expect(budget.recordRateLimit).toHaveBeenCalledTimes(1);
    expect(budget.recordRateLimit).toHaveBeenCalledWith(expect.objectContaining({ pointsSpentThisHour: 55 }));
  });

  it("fails, and caches nothing, when one page fails", async () => {
    wcl.wclQuery
      .mockResolvedValue(logsPage([]))
      .mockResolvedValueOnce(found(RAW_SAGE))
      .mockResolvedValueOnce(logsPage(["aaaaaaaaaaaaaaaa"]))
      .mockRejectedValueOnce(new wcl.WCLError("timeout"));
    await expect(getGuildPage(SAGE)).rejects.toMatchObject({ kind: "timeout" });
    expect([...cache.store.keys()].some((key) => key.includes(":page:"))).toBe(false);
  });

  it("is null for a guild no site has", async () => {
    wcl.wclQuery.mockResolvedValue(found(null));
    expect(await getGuildPage(SAGE)).toBeNull();
  });
});

describe("findReportGuild", () => {
  it("names the guild a log was made for, and the site to find it on", async () => {
    wcl.wclQuery.mockResolvedValueOnce({
      reportData: { report: { guild: RAW_SAGE, zone: { expansion: { id: 1001 } }, masterData: { gameVersion: 2 } } },
    });
    expect(await findReportGuild("aaaaaaaaaaaaaaaa")).toEqual({ ref: SAGE, site: "classic" });
  });

  it("says nothing for a personal log, an anonymous one or a bad code", async () => {
    wcl.wclQuery.mockResolvedValueOnce({ reportData: { report: { guild: null, zone: null } } });
    expect(await findReportGuild("aaaaaaaaaaaaaaaa")).toBeNull();
    expect(await findReportGuild("a:aaaaaaaaaaaaaaaa")).toBeNull();
    expect(await findReportGuild("../etc")).toBeNull();
    expect(wcl.wclQuery).toHaveBeenCalledTimes(1);
  });
});
