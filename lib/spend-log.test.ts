import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Stands in for Next: keeps what was scheduled for after the response.
const scheduled = vi.hoisted(() => ({ tasks: [] as Array<() => Promise<void>>, insideRequest: true }));
vi.mock("next/server", () => ({
  after: (task: () => Promise<void>) => {
    if (!scheduled.insideRequest) throw new Error("`after` was called outside a request scope");
    scheduled.tasks.push(task);
  },
}));

const FIVE_MINUTES = 5 * 60_000;
const hour = (fraction: number, pointsResetIn = 1800) => ({
  limitPerHour: 18000,
  pointsSpentThisHour: 18000 * fraction,
  pointsResetIn,
});

const capture = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response("{}"));

async function load() {
  vi.resetModules();
  return import("./spend-log");
}

/** Ends the request, then returns every event that went to PostHog so far. */
async function events() {
  for (const task of scheduled.tasks.splice(0)) await task();
  return capture.mock.calls.map(([url, init]) => ({
    url,
    ...(JSON.parse(String(init.body)) as { event: string; properties: Record<string, unknown> }),
  }));
}

beforeEach(() => {
  Reflect.deleteProperty(globalThis, "parseforgeSpendTally");
  Reflect.deleteProperty(globalThis, "parseforgeQuotaHour");
  Object.assign(scheduled, { tasks: [], insideRequest: true });
  capture.mockClear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-01T05:00:00Z"));
  vi.stubGlobal("fetch", capture);
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the spending sent to PostHog", () => {
  it("is one event after the response, counted by lane and by query", async () => {
    const { countQuery, countRefusal } = await load();
    countQuery("visitor", "RaidOverview", hour(0.4));
    countQuery("visitor", "RaidOverview", hour(0.41));
    countQuery("visitor", "PlayerFullData", hour(0.42));
    countQuery("search", "ReportMeta", hour(0.42));
    countRefusal("crawler");
    countRefusal("crawler");
    expect(capture).not.toHaveBeenCalled();

    const [event, ...rest] = await events();
    expect(rest).toEqual([]);
    expect(event).toMatchObject({
      url: "https://us.i.posthog.com/i/v0/e/",
      api_key: "phc_test",
      event: "wcl_spend",
      distinct_id: "parseforge-server",
      properties: {
        sent: { visitor: { RaidOverview: 2, PlayerFullData: 1 }, search: { ReportMeta: 1 } },
        refused: { crawler: 2 },
        sent_visitor: 3,
        sent_search: 1,
        sent_crawler: 0,
        sent_supporter: 0,
        refused_crawler: 2,
        refused_search: 0,
        refused_visitor: 0,
        spent: 0.42,
        spent_points: 7560,
        limit: 18000,
        reset_in: 1800,
      },
    });
  });

  it("is not about anyone: no person, no place", async () => {
    const { countQuery } = await load();
    countQuery("visitor", "RaidOverview", hour(0.4));
    const [{ properties }] = await events();
    expect(properties).toMatchObject({ $process_person_profile: false, $geoip_disable: true });
    expect(Object.keys(properties).sort()).toEqual(
      [
        "$geoip_disable",
        "$process_person_profile",
        "limit",
        "refused",
        "refused_crawler",
        "refused_search",
        "refused_supporter",
        "refused_visitor",
        "reset_in",
        "seconds",
        "sent",
        "sent_crawler",
        "sent_search",
        "sent_supporter",
        "sent_visitor",
        "spent",
        "spent_points",
      ].sort(),
    );
  });

  it("goes at most once in five minutes, and then holds what built up since", async () => {
    const { countQuery, countRefusal } = await load();
    countQuery("visitor", "RaidOverview", hour(0.1));
    expect(await events()).toHaveLength(1);

    vi.advanceTimersByTime(FIVE_MINUTES - 1000);
    countQuery("visitor", "PlayerFullData", hour(0.2, 1501));
    countRefusal("search");
    expect(scheduled.tasks).toHaveLength(0);

    vi.advanceTimersByTime(1000);
    countQuery("visitor", "PlayerFullData", hour(0.3, 1500));
    expect(scheduled.tasks).toHaveLength(1);

    const [, second] = await events();
    expect(second.properties).toMatchObject({
      seconds: 300,
      sent: { visitor: { PlayerFullData: 2 } },
      sent_visitor: 2,
      refused_search: 1,
      spent: 0.3,
    });
  });

  it("leaves the hour's figures out once that hour is over", async () => {
    const { countQuery, countRefusal } = await load();
    countQuery("visitor", "RaidOverview", hour(0.9, 60));
    await events();

    vi.advanceTimersByTime(FIVE_MINUTES);
    countRefusal("crawler");
    const [, later] = await events();
    expect(later.properties).toMatchObject({ refused_crawler: 1 });
    expect(later.properties).not.toHaveProperty("spent");
  });

  it("is sent straight away where there is no request to wait for", async () => {
    scheduled.insideRequest = false;
    const { countQuery } = await load();
    countQuery("visitor", "RaidOverview", hour(0.4));
    await vi.waitFor(() => expect(capture).toHaveBeenCalledTimes(1));
  });

  it("never reaches a visitor when PostHog doesn't answer", async () => {
    capture.mockRejectedValueOnce(new Error("offline"));
    const { countQuery } = await load();
    countQuery("visitor", "RaidOverview", hour(0.4));
    await expect(events()).resolves.toHaveLength(1);
  });

  it("stays off without a PostHog key", async () => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
    const { countQuery, countRefusal } = await load();
    countQuery("visitor", "RaidOverview", hour(0.4));
    countRefusal("crawler");
    expect(scheduled.tasks).toHaveLength(0);
    expect(await events()).toEqual([]);
  });
});

describe("what the lanes report", () => {
  it("counts an answered query under the lane that asked, and a refusal under the lane turned away", async () => {
    vi.resetModules();
    const { inLane, laneWait, noteQuota } = await import("./quota");
    inLane("visitor", () => noteQuota(hour(0.5), "query RaidOverview($code: String!) { a }"));
    inLane("search", () => noteQuota(hour(0.5), "query ReportMeta($code: String!) { a }"));
    expect(inLane("crawler", laneWait)).toBe(1800);
    expect(inLane("search", laneWait)).toBe(1800);
    expect(inLane("visitor", laneWait)).toBeNull();

    const [{ properties }] = await events();
    expect(properties).toMatchObject({
      sent: { visitor: { RaidOverview: 1 }, search: { ReportMeta: 1 } },
      refused: { crawler: 1, search: 1 },
      sent_crawler: 0,
      spent: 0.5,
    });
  });
});
