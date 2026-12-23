// ─── Guild lookups ───────────────────────────────────────────────────────
// Finds a guild on Warcraft Logs and lists its last raid nights, for the guild
// page. Server only. Everything comes from the public client API with the key
// the analyzer already uses: no login, and only logs the uploader made public.
// Names and links are in lib/guild-links.ts; the grouping in lib/raid-nights.ts.

import { wclQuery, WCLError } from "./wcl-client";
import { cacheGet, cacheSet } from "./kv-cache";
import { logEvent } from "./observability";
import { hasBudget, recordRateLimit } from "./rankings/budget";
import { reportGameVersion } from "./game-versions";
import { isValidReportCode } from "./api-utils";
import {
  LOGS_SITES,
  isGuildRegion,
  makeGuildRef,
  siteHost,
  type GuildRef,
  type GuildRegion,
  type LogsSite,
} from "./guild-links";
import { groupRaidNights, listableReports, toGuildLog, type RaidNight, type RawReport } from "./raid-nights";

export interface GuildIdentity {
  id: number;
  name: string;
  /** The realm's name for people: "Old Blanchy". */
  serverName: string;
  server: string;
  region: GuildRegion;
  site: LogsSite;
}

export interface GuildPage {
  guild: GuildIdentity;
  nights: RaidNight[];
  /** The guild on Warcraft Logs. */
  logsUrl: string;
}

interface RawGuild {
  id: number;
  name: string;
  server: { name: string; slug: string; region: { compactName: string } };
}

const GUILD_FIELDS = "id name server { name slug region { compactName } }";

export const GUILD_LOOKUP_QUERY = `
  query GuildLookup($name: String!, $serverSlug: String!, $serverRegion: String!) {
    guildData {
      guild(name: $name, serverSlug: $serverSlug, serverRegion: $serverRegion) { ${GUILD_FIELDS} }
    }
  }
`;

export const GUILD_BY_ID_QUERY = `
  query GuildById($id: Int!) {
    guildData {
      guild(id: $id) { ${GUILD_FIELDS} }
    }
  }
`;

/**
 * A guild page shows the last 20 logs: about two weeks of a guild with several
 * loggers. Warcraft Logs takes about 0.2 seconds for each log's boss pulls, but
 * answers separate requests side by side. So the 20 are asked for as four small
 * pages at once, not as one that takes 5 seconds.
 */
const LOG_PAGES = [1, 2, 3, 4];
const LOGS_PER_PAGE = 5;

export const GUILD_REPORTS_QUERY = `
  query GuildReports($guildID: Int!, $limit: Int!, $page: Int!) {
    reportData {
      reports(guildID: $guildID, limit: $limit, page: $page) {
        data {
          code
          title
          startTime
          endTime
          visibility
          owner { name }
          zone { id name expansion { id } }
          fights(killType: Encounters) { id encounterID name kill bossPercentage startTime endTime }
        }
      }
    }
    rateLimitData { limitPerHour pointsSpentThisHour pointsResetIn }
  }
`;

export const REPORT_GUILD_QUERY = `
  query ReportGuild($code: String!) {
    reportData {
      report(code: $code) {
        guild { ${GUILD_FIELDS} }
        zone { expansion { id } }
        masterData { gameVersion }
      }
    }
  }
`;

const FOUND_TTL_MS = 24 * 60 * 60 * 1000;
const MISSING_TTL_MS = 15 * 60 * 1000;
const PAGE_TTL_MS = 10 * 60 * 1000;
const CACHE_PREFIX = "guild:v1";

function siteApi(site: LogsSite): string {
  return `https://${siteHost(site)}/api/v2/client`;
}

/** Which site to ask first, then the rest. */
function sitesFor(preferred: LogsSite | null): LogsSite[] {
  return preferred ? [preferred, ...LOGS_SITES.filter((s) => s !== preferred)] : [...LOGS_SITES];
}

function toIdentity(raw: RawGuild, site: LogsSite): GuildIdentity | null {
  const region = raw.server.region.compactName.toLowerCase();
  if (!isGuildRegion(region)) return null;
  return { id: raw.id, name: raw.name, serverName: raw.server.name, server: raw.server.slug, region, site };
}

/**
 * Lookups wait while the hourly point budget is nearly spent: a guild page is
 * never worth a report that won't open. An unknown budget lets them through,
 * because nothing has recorded one until the first guild page does.
 */
async function guardBudget(): Promise<void> {
  const budget = await hasBudget();
  if (budget.reason === "at-gate") {
    logEvent("guild_budget_gate", { spent_fraction: budget.spentFraction ?? -1 });
    throw new WCLError("rate_limited", "guild lookups paused at the point budget gate");
  }
}

/** The site answered that it has no such guild, or realm, as an error rather than a null. */
function saysNotFound(err: unknown): boolean {
  return err instanceof WCLError && err.kind === "not_found";
}

/**
 * The site has no client API at all: its endpoint answers 404 however it's
 * asked. Waiting won't change that, so it isn't an outage to report.
 * (lib/wcl-client.ts words every HTTP failure as "HTTP <status>: <body>".)
 */
function hasNoApi(err: unknown): boolean {
  return err instanceof WCLError && err.kind === "upstream" && /^HTTP 404\b/.test(err.message);
}

/**
 * Asks each site in turn. A site that says "no such guild", or has no API,
 * doesn't have it. Otherwise the first site's failure is the answer, and a later
 * site that fails also counts as not having the guild, so a site that is down
 * can't turn "no such guild" into an error.
 */
async function askSites<T>(sites: readonly LogsSite[], ask: (site: LogsSite) => Promise<T | null>): Promise<T | null> {
  for (const [i, site] of sites.entries()) {
    try {
      const found = await ask(site);
      if (found) return found;
    } catch (err) {
      if (saysNotFound(err)) continue;
      if (hasNoApi(err)) {
        logEvent("guild_site_no_api", { site });
        continue;
      }
      const kind = err instanceof WCLError ? err.kind : "upstream";
      if (i === 0 || kind === "rate_limited" || kind === "timeout") throw err;
      logEvent("guild_site_failed", { site, kind });
    }
  }
  return null;
}

async function lookup(key: string, preferred: LogsSite | null, query: string, variables: Record<string, unknown>) {
  const cached = await cacheGet<{ guild: GuildIdentity | null }>(key);
  if (cached) return cached.guild;

  await guardBudget();
  const guild = await askSites(sitesFor(preferred), async (site) => {
    const data = await wclQuery<{ guildData: { guild: RawGuild | null } }>(query, variables, siteApi(site));
    return data.guildData.guild ? toIdentity(data.guildData.guild, site) : null;
  });

  await cacheSet(key, { guild }, guild ? FOUND_TTL_MS : MISSING_TTL_MS);
  return guild;
}

/** The guild behind a name, on whichever site has it. Null when none does. */
export function findGuild(ref: GuildRef, preferred: LogsSite | null = null): Promise<GuildIdentity | null> {
  const key = `${CACHE_PREFIX}:find:${preferred ?? "any"}:${ref.region}:${ref.server}:${ref.name.toLowerCase()}`;
  return lookup(key, preferred, GUILD_LOOKUP_QUERY, {
    name: ref.name,
    serverSlug: ref.server,
    serverRegion: ref.region.toUpperCase(),
  });
}

/** For a pasted `/guild/id/123` link. */
export async function findGuildById(id: number, preferred: LogsSite | null = null): Promise<GuildIdentity | null> {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return lookup(`${CACHE_PREFIX}:id:${preferred ?? "any"}:${id}`, preferred, GUILD_BY_ID_QUERY, { id });
}

/**
 * The guild a report was logged for. Reports open on the default host, so this
 * needs no site; the report's game says which site the guild page should ask.
 */
export async function findReportGuild(code: string): Promise<{ ref: GuildRef; site: LogsSite } | null> {
  if (!isValidReportCode(code) || code.startsWith("a:")) return null;
  const data = await wclQuery<{
    reportData: {
      report: {
        guild: RawGuild | null;
        zone: { expansion?: { id: number } } | null;
        masterData?: { gameVersion?: number };
      } | null;
    };
  }>(REPORT_GUILD_QUERY, { code });
  const report = data.reportData.report;
  if (!report?.guild) return null;
  const site: LogsSite = reportGameVersion(report) === "forever" ? "forever" : "classic";
  const identity = toIdentity(report.guild, site);
  const ref = identity && makeGuildRef(identity.region, identity.server, identity.name);
  return ref ? { ref, site } : null;
}

interface GuildReportsData {
  reportData: { reports: { data: RawReport[] } | null };
  rateLimitData?: { pointsSpentThisHour?: number } | null;
}

/** The guild's last logs. One page that fails fails them all: a gap would look like a night off. */
async function fetchLogs(guild: GuildIdentity): Promise<RawReport[]> {
  const pages = await Promise.all(
    LOG_PAGES.map((page) =>
      wclQuery<GuildReportsData>(
        GUILD_REPORTS_QUERY,
        { guildID: guild.id, limit: LOGS_PER_PAGE, page },
        siteApi(guild.site),
      ),
    ),
  );

  // Each page reports the points spent when it was answered, so the highest is the latest.
  const spent = (data: GuildReportsData) => data.rateLimitData?.pointsSpentThisHour ?? -1;
  await recordRateLimit(pages.reduce((a, b) => (spent(b) > spent(a) ? b : a)).rateLimitData);

  // A log uploaded between two answers pushes another onto the next page, so it can come twice.
  const byCode = new Map(pages.flatMap((p) => p.reportData.reports?.data ?? []).map((r) => [r.code, r]));
  return [...byCode.values()];
}

/** A guild found by name, with its last raid nights. Null when no site has it. */
export async function getGuildPage(ref: GuildRef, preferred: LogsSite | null = null): Promise<GuildPage | null> {
  const guild = await findGuild(ref, preferred);
  if (!guild) return null;

  const key = `${CACHE_PREFIX}:page:${guild.site}:${guild.id}`;
  const cached = await cacheGet<GuildPage>(key);
  if (cached) return cached;

  await guardBudget();
  const logs = listableReports(await fetchLogs(guild)).map((r) => toGuildLog(r, guild.site));
  const page: GuildPage = {
    guild,
    nights: groupRaidNights(logs),
    logsUrl: `https://${siteHost(guild.site)}/guild/id/${guild.id}`,
  };
  await cacheSet(key, page, PAGE_TTL_MS);
  logEvent("guild_page_built", { site: guild.site, logs: logs.length, nights: page.nights.length });
  return page;
}
