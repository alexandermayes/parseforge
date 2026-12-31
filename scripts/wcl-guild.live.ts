// Live checks for the guild page, against the real Warcraft Logs API.
//
//   npm run check-wcl-live
//
// Needs WCL_CLIENT_ID and WCL_CLIENT_SECRET, in the environment or in .env.local.
// Optional: WCL_LIVE_ANON_CODE, an anonymous report code ("a:…"), to prove the
// report query still opens one. Costs a few dozen of the key's hourly points.
//
// The schema itself was checked against the published docs on 2026-12-20
// (guilddata, report, reportfight, killtype, server and region pages). What
// only a real call can show is checked here, through the app's own functions:
//   - a Classic guild resolves by id, then by name, realm slug and region;
//   - its reports come back with boss pulls only, and what they cost;
//   - a guild that doesn't exist is "not found", not an outage;
//   - whether forever.warcraftlogs.com has a client API, and that asking it
//     first never hides a Classic guild;
//   - a report names its guild, and `@include(if: $withGuild)` leaves it out.
//
// Shared caches are switched off first, so nothing here touches production's Redis.

import { existsSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
for (const name of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"]) {
  delete process.env[name];
}

const HAS_KEYS = Boolean(process.env.WCL_CLIENT_ID && process.env.WCL_CLIENT_SECRET);

/** A real, public Classic guild (Sage, Dreamscythe US), the one the fixtures were recorded from. */
const KNOWN_GUILD_ID = 816114;
/** The example report: public, logged to personal logs, so it has no guild. */
const PERSONAL_REPORT = "ZjKgNYxVcAqR8pGJ";

const FOREVER_API = "https://forever.warcraftlogs.com/api/v2/client";

type Guild = typeof import("../lib/guild");
type Client = typeof import("../lib/wcl-client");
type Queries = typeof import("../lib/wcl-queries");

let guild: Guild;
let client: Client;
let queries: Queries;

describe.skipIf(!HAS_KEYS)("Warcraft Logs, live", () => {
  beforeAll(async () => {
    // Imported only now, after the environment above is settled.
    guild = await import("../lib/guild");
    client = await import("../lib/wcl-client");
    queries = await import("../lib/wcl-queries");
  });

  let ref: { region: "us" | "eu" | "kr" | "tw" | "cn"; server: string; name: string };
  let publicGuildReport: string | undefined;

  it("finds a Classic guild by id, then by its name, realm and region", async () => {
    const byId = await guild.findGuildById(KNOWN_GUILD_ID);
    expect(byId, "guild 816114 should still exist on classic.warcraftlogs.com").not.toBeNull();
    expect(byId?.site).toBe("classic");
    ref = { region: byId!.region, server: byId!.server, name: byId!.name };
    console.log(`guild ${KNOWN_GUILD_ID}: ${byId!.name}, ${byId!.serverName} (${byId!.region.toUpperCase()})`);

    const byName = await guild.findGuild(ref);
    expect(byName?.id).toBe(KNOWN_GUILD_ID);
  });

  it("lists its public logs as raid nights, with boss pulls only", async () => {
    const before = await client.wclQuery<{ rateLimitData: { pointsSpentThisHour: number } }>(
      // Two names, so the client's query cache can't answer the second from the first.
      "query PointsBefore { rateLimitData { pointsSpentThisHour } }",
    );
    const page = await guild.getGuildPage(ref);
    const after = await client.wclQuery<{ rateLimitData: { pointsSpentThisHour: number } }>(
      "query PointsAfter { rateLimitData { pointsSpentThisHour } }",
    );
    expect(page).not.toBeNull();
    const logs = page!.nights.flatMap((n) => [n.main, ...n.others]);
    console.log(
      `${logs.length} public logs in ${page!.nights.length} nights; the page cost about ` +
        `${(after.rateLimitData.pointsSpentThisHour - before.rateLimitData.pointsSpentThisHour).toFixed(2)} points`,
    );
    for (const log of logs) {
      expect(log.code).toMatch(/^[a-zA-Z0-9]{10,20}$/);
      expect(log.kills).toBeLessThanOrEqual(log.pulls);
      for (const boss of log.bosses) expect(boss.encounterID).toBeGreaterThan(0);
    }
    if (logs.length > 0) {
      const busiest = page!.nights[0].main;
      console.log(`last night: ${busiest.zone ?? busiest.title}, ${busiest.kills}/${busiest.pulls} kills/pulls`);
    }
    publicGuildReport = logs[0]?.code;
  });

  it("calls a guild that doesn't exist not found, not an outage", async () => {
    const missing = await guild.findGuild({ ...ref, name: "Zzqv Not A Real Guild" });
    expect(missing).toBeNull();
  });

  it("says whether WoW Forever has a client API, and never hides a Classic guild behind it", async () => {
    let forever: string;
    try {
      await client.wclQuery("query Ping { rateLimitData { limitPerHour } }", {}, FOREVER_API);
      forever = "has a client API";
    } catch (err) {
      forever = `answered ${err instanceof client.WCLError ? `${err.kind}: ${err.message.slice(0, 80)}` : String(err)}`;
    }
    console.log(`forever.warcraftlogs.com ${forever}`);

    const askedForeverFirst = await guild.findGuild(ref, "forever");
    expect(askedForeverFirst?.id).toBe(KNOWN_GUILD_ID);
    expect(askedForeverFirst?.site).toBe("classic");
  });

  it("names a guild log's guild, and leaves it out when told to", async () => {
    if (!publicGuildReport) return console.log("no public guild log to check with");
    const withGuild = await client.wclQuery<{ reportData: { report: { guild?: { name: string } | null } } }>(
      queries.REPORT_META_QUERY,
      queries.reportMetaVariables(publicGuildReport),
    );
    expect(withGuild.reportData.report.guild?.name).toBe(ref.name);

    const without = await client.wclQuery<{ reportData: { report: Record<string, unknown> } }>(
      queries.REPORT_META_QUERY,
      { code: publicGuildReport, withGuild: false },
    );
    expect(without.reportData.report).not.toHaveProperty("guild");

    expect(await guild.findReportGuild(publicGuildReport)).toEqual({ ref, site: "classic" });
  });

  it("finds no guild for a personal log", async () => {
    const meta = await client.wclQuery<{ reportData: { report: { guild?: unknown } } }>(
      queries.REPORT_META_QUERY,
      queries.reportMetaVariables(PERSONAL_REPORT),
    );
    expect(meta.reportData.report.guild ?? null).toBeNull();
    expect(await guild.findReportGuild(PERSONAL_REPORT)).toBeNull();
  });

  it.skipIf(!process.env.WCL_LIVE_ANON_CODE?.startsWith("a:"))("still opens an anonymous log", async () => {
    const code = process.env.WCL_LIVE_ANON_CODE!;
    const meta = await client.wclQuery<{ reportData: { report: { title: string } } }>(
      queries.REPORT_META_QUERY,
      queries.reportMetaVariables(code),
    );
    expect(meta.reportData.report.title).toBeTruthy();
  });
});

describe.skipIf(HAS_KEYS)("Warcraft Logs, live", () => {
  it("needs WCL_CLIENT_ID and WCL_CLIENT_SECRET, in the environment or .env.local", () => {
    console.log("No Warcraft Logs keys found: nothing was checked.");
  });
});
