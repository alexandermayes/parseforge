import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

const at = (fraction: number, pointsResetIn = 1800) => ({
  limitPerHour: 18000,
  pointsSpentThisHour: 18000 * fraction,
  pointsResetIn,
});

async function load() {
  vi.resetModules();
  return import("./quota");
}

beforeEach(() => {
  Reflect.deleteProperty(globalThis, "parseforgeQuotaHour");
  Reflect.deleteProperty(globalThis, "parseforgeCallerLedger");
  vi.useFakeTimers();
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("laneWait", () => {
  it("never lets a crawler spend, whatever is known about the hour", async () => {
    const { inLane, laneWait, noteQuota } = await load();
    // A server that has just started knows nothing, and that is no way in.
    expect(inLane("crawler", laneWait)).toBe(3600);

    noteQuota(at(0.01), "query A { a }");
    expect(inLane("crawler", laneWait)).toBe(1800);
    expect(inLane("visitor", laneWait)).toBeNull();
    expect(laneWait()).toBeNull();
  });

  it("lets everyone else through until Warcraft Logs has said what is spent", async () => {
    const { inLane, laneWait } = await load();
    expect(inLane("search", laneWait)).toBeNull();
    expect(inLane("visitor", laneWait)).toBeNull();
  });

  it("lets a search engine spend only what the hour is not on course to use", async () => {
    const { inLane, laneWait, noteQuota } = await load();
    // Half the hour gone, so half of their 30% is out: 15%.
    noteQuota(at(0.14), "query A { a }");
    expect(inLane("search", laneWait)).toBeNull();

    // 18% is where their line gets to at 36 minutes, six minutes from now.
    noteQuota(at(0.18), "query A { a }");
    expect(inLane("search", laneWait)).toBe(360);
    expect(inLane("visitor", laneWait)).toBeNull();

    vi.advanceTimersByTime(361_000);
    expect(inLane("search", laneWait)).toBeNull();
  });

  it("gives a search engine nothing in an hour visitors are using", async () => {
    const { inLane, laneWait, noteQuota } = await load();
    // More than their line ever reaches, so the wait is the rest of the hour.
    noteQuota(at(0.5), "query A { a }");
    expect(inLane("search", laneWait)).toBe(1800);
    expect(inLane("visitor", laneWait)).toBeNull();
  });

  it("starts over when the hour does", async () => {
    const { inLane, laneWait, noteQuota } = await load();
    noteQuota(at(0.95, 60), "query A { a }");
    expect(inLane("search", laneWait)).toBe(60);

    vi.advanceTimersByTime(61_000);
    expect(inLane("search", laneWait)).toBeNull();
    expect(inLane("crawler", laneWait)).toBe(3600);

    // A minute into the next hour.
    noteQuota(at(0.001, 3540), "query A { a }");
    expect(inLane("search", laneWait)).toBeNull();
  });

  it("isn't talked down by an answer that arrives late", async () => {
    const { inLane, laneWait, noteQuota } = await load();
    noteQuota(at(0.8), "query A { a }");
    noteQuota(at(0.1), "query B { b }");
    expect(inLane("search", laneWait)).toBe(1800);
  });

  it("is shared by pages and API routes, which each load their own copy of the module", async () => {
    const page = await load();
    const route = await load();
    page.noteQuota(at(0.8), "query A { a }");
    expect(route.inLane("search", route.laneWait)).toBe(1800);
  });

  it("ignores an answer without usable figures", async () => {
    const { inLane, laneWait, noteQuota } = await load();
    noteQuota(at(0.8), "query A { a }");
    noteQuota(undefined, "query B { b }");
    noteQuota({ limitPerHour: 0, pointsSpentThisHour: 1, pointsResetIn: 1 }, "query B { b }");
    expect(inLane("search", laneWait)).toBe(1800);
  });
});

describe("with supporters", () => {
  const TIER = {
    NEXT_PUBLIC_PATREON_URL: "https://www.patreon.com/test",
    DISCORD_CLIENT_ID: "1",
    DISCORD_CLIENT_SECRET: "test-client-secret",
    DISCORD_BOT_TOKEN: "test-bot-token",
    SUPPORTER_ROLE_ID: "2",
  };
  const tierOn = () => Object.entries(TIER).forEach(([name, value]) => vi.stubEnv(name, value));

  it("keeps the last tenth of the hour for them", async () => {
    tierOn();
    const { inLane, laneWait, noteQuota } = await load();
    noteQuota(at(0.89), "query A { a }");
    expect(inLane("visitor", laneWait)).toBeNull();

    noteQuota(at(0.9), "query A { a }");
    expect(inLane("visitor", laneWait)).toBe(1800);
    expect(inLane("supporter", laneWait)).toBeNull();
  });

  it("says when a supporter wouldn't have had to wait", async () => {
    tierOn();
    const { inLane, noteQuota, supportersPass } = await load();
    expect(supportersPass()).toBe(false);
    noteQuota(at(0.92), "query A { a }");
    expect(inLane("visitor", supportersPass)).toBe(true);
    expect(inLane("crawler", supportersPass)).toBe(false);
    noteQuota(at(1), "query A { a }");
    expect(inLane("visitor", supportersPass)).toBe(false);
  });

  it("puts a signed-in supporter in their lane, and nobody who only says so", async () => {
    tierOn();
    const { laneFor } = await load();
    const { newSession, sealSession } = await import("./session");
    const cookie = (supporter: boolean) =>
      new Headers({ "user-agent": CHROME, cookie: `a=1; pf_session=${sealSession(newSession({ id: "3", name: "Leeroy" }, supporter))}` });

    expect(laneFor(cookie(true))).toBe("supporter");
    expect(laneFor(cookie(false))).toBe("visitor");
    expect(laneFor(new Headers({ "user-agent": CHROME, cookie: "pf_member=supporter" }))).toBe("visitor");
    expect(laneFor(new Headers({ "user-agent": CHROME, "x-parseforge-supporter": "1" }))).toBe("visitor");
  });

  it("takes the Discord bot's word for a member, but only with its key", async () => {
    tierOn();
    const { laneFor } = await load();
    const key = "k".repeat(40);
    vi.stubEnv("BOT_INTERNAL_API_KEY", key);
    const from = (init: Record<string, string>) => laneFor(new Headers({ "user-agent": "undici/6.0", ...init }));

    expect(from({ "x-parseforge-bot-key": key, "x-parseforge-supporter": "1" })).toBe("supporter");
    expect(from({ "x-parseforge-bot-key": key })).toBe("visitor");
    expect(from({ "x-parseforge-bot-key": "wrong", "x-parseforge-supporter": "1" })).toBe("crawler");
  });

  it("has no supporter lane while any of the setup is missing", async () => {
    tierOn();
    const { newSession, sealSession } = await import("./session");
    const cookie = `pf_session=${sealSession(newSession({ id: "3", name: "Leeroy" }, true))}`;
    vi.stubEnv("SUPPORTER_ROLE_ID", "");
    const { inLane, laneFor, laneWait, noteQuota } = await load();
    expect(laneFor(new Headers({ "user-agent": CHROME, cookie }))).toBe("visitor");
    noteQuota(at(0.95), "query A { a }");
    expect(inLane("visitor", laneWait)).toBeNull();
  });
});

describe("quotaWait", () => {
  it("says when the points come back only if they are what ran out", async () => {
    const { noteQuota, quotaWait } = await load();
    expect(quotaWait()).toBeNull();
    noteQuota(at(0.5), "query A { a }");
    expect(quotaWait()).toBeNull();
    noteQuota(at(0.99), "query A { a }");
    expect(quotaWait()).toBe(1800);
  });
});

describe("laneFor", () => {
  const headers = (init: Record<string, string>) => new Headers(init);
  const DISCORDBOT = "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)";
  const GPTBOT = "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot";

  it("tells people and crawlers apart by user agent", async () => {
    const { laneFor } = await load();
    expect(laneFor(headers({ "user-agent": CHROME }))).toBe("visitor");
    expect(laneFor(headers({ "user-agent": GOOGLEBOT }))).toBe("crawler");
    expect(laneFor(headers({}))).toBe("crawler");
  });

  it("lets a search engine look a report up for the page, and for nothing else", async () => {
    const { laneFor } = await load();
    expect(laneFor(headers({ "user-agent": GOOGLEBOT }), "page")).toBe("search");
    // What its renderer asks the API for once the page is open.
    expect(laneFor(headers({ "user-agent": GOOGLEBOT }), "data")).toBe("crawler");
  });

  it("gives no other crawler a lookup, page or not", async () => {
    const { laneFor } = await load();
    for (const userAgent of [DISCORDBOT, GPTBOT, "curl/8.5.0", ""]) {
      expect(laneFor(headers({ "user-agent": userAgent }), "page")).toBe("crawler");
    }
    expect(laneFor(headers({ "user-agent": CHROME }), "page")).toBe("visitor");
  });

  it("counts our own Discord bot as the member it asks for", async () => {
    const { laneFor } = await load();
    const key = "k".repeat(40);
    vi.stubEnv("BOT_INTERNAL_API_KEY", key);
    expect(laneFor(headers({ "user-agent": "undici/6.0", "x-parseforge-bot-key": key }))).toBe("visitor");
    expect(laneFor(headers({ "user-agent": "undici/6.0", "x-parseforge-bot-key": "wrong" }))).toBe("crawler");
  });
});

describe("callerWait", () => {
  const ADDRESS = "203.0.113.7";
  const MEMBER = "discord:123456789012345678";

  async function spend(caller: string, queries: number, lane: "visitor" | "supporter" = "visitor") {
    const quota = await load();
    vi.setSystemTime(new Date("2027-01-01T15:20:00Z"));
    for (let i = 0; i < queries; i++) quota.inLane(lane, () => quota.noteQuota(at(0.1), "query A { a }"), caller);
    return quota;
  }

  it("makes a caller wait out the hour once it has had 300 queries answered", async () => {
    const { callerWait, inLane } = await spend(ADDRESS, 299);
    expect(inLane("visitor", callerWait, ADDRESS)).toBeNull();

    const { callerWait: wait, inLane: lane } = await spend(ADDRESS, 1);
    expect(lane("visitor", wait, ADDRESS)).toBe(2400);
    // The hour has plenty left, so this is nobody else's problem.
    expect(lane("visitor", wait, "203.0.113.8")).toBeNull();
    expect(lane("visitor", wait)).toBeNull();
    expect(wait()).toBeNull();
  });

  it("gives a supporter three times as much", async () => {
    const { callerWait, inLane } = await spend(MEMBER, 899, "supporter");
    expect(inLane("supporter", callerWait, MEMBER)).toBeNull();
    // The same member without the role has long since had theirs.
    expect(inLane("visitor", callerWait, MEMBER)).toBe(2400);

    const { callerWait: wait, inLane: lane } = await spend(MEMBER, 1, "supporter");
    expect(lane("supporter", wait, MEMBER)).toBe(2400);
  });

  it("takes who is asking from the request", async () => {
    const { callerWait, forRequest } = await spend(ADDRESS, 300);
    const from = (address: string) => new Headers({ "user-agent": CHROME, "x-forwarded-for": address });
    expect(forRequest(from(ADDRESS), callerWait)).toBe(2400);
    expect(forRequest(from("203.0.113.8"), callerWait)).toBeNull();
  });
});
