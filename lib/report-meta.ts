import { cache } from "react";
import { after, connection } from "next/server";
import { headers } from "next/headers";
import { wclQuery, WCLError } from "@/lib/wcl-client";
import { REPORT_META_QUERY, reportMetaVariables } from "@/lib/wcl-queries";
import { isValidReportCode } from "@/lib/api-utils";
import { forgetRecentReport, recordRecentReport } from "@/lib/kv-cache";
import { maybeAnnounceReport } from "@/lib/discord-announce";
import { sharedCache } from "@/lib/shared-cache";
import { classifyUserAgent } from "@/lib/crawler-ua";
import { logEvent } from "@/lib/observability";
import { getGameVersion, reportGameVersion } from "@/lib/game-versions";
import { guildPath, makeGuildRef } from "@/lib/guild-links";
import type { WCLReportData, ReportMeta } from "@/lib/wcl-types";

/**
 * Map a raw WCL report payload into our ReportMeta shape. Shared by the
 * `/api/report/[code]` route and server-side rendering (see `getReportMeta`)
 * so the mapping lives in exactly one place.
 */
export function mapReportMeta(report: WCLReportData): ReportMeta {
  const gameVersion = reportGameVersion(report);
  const guild = report.guild;
  const guildRef = guild && makeGuildRef(guild.server.region.compactName, guild.server.slug, guild.name);
  const bossFights = report.fights.filter((f) => f.encounterID > 0);
  // A log names everyone it saw, and a walk through a city adds hundreds.
  const fought = new Set((bossFights.length > 0 ? bossFights : report.fights).flatMap((f) => f.friendlyPlayers ?? []));
  return {
    title: report.title,
    owner: report.owner?.name ?? "Unknown",
    // Dungeon-only logs have no zone; name the game rather than say "Unknown".
    zone: report.zone?.name ?? getGameVersion(gameVersion).label,
    gameVersion,
    ...(guild &&
      guildRef && {
        guild: { name: guild.name, path: guildPath(guildRef, gameVersion === "forever" ? "forever" : null) },
      }),
    fights: bossFights.map((f) => ({
      id: f.id,
      name: f.name,
      encounterID: f.encounterID,
      kill: f.kill,
      difficulty: f.difficulty,
      bossPercentage: f.bossPercentage,
      duration: f.endTime - f.startTime,
    })),
    players: report.masterData.actors
      .filter((a) => a.type === "Player" && (fought.size === 0 || fought.has(a.id)))
      .map((a) => ({
        id: a.id,
        name: a.name,
        type: a.subType,
        subType: a.subType,
        icon: a.icon ?? a.subType,
      })),
  };
}

/**
 * The sitemap and the homepage list raids with a boss kill in them. The rest
 * still open from a link. Reports listed before this was the rule drop out the
 * next time they are opened, and a raid that is still going gets listed on the
 * first visit after its first kill.
 */
async function listReport(code: string, report: WCLReportData): Promise<void> {
  const killed = report.fights.some((f) => f.encounterID > 0 && f.kill);
  await (killed ? recordRecentReport(code, Date.now()) : forgetRecentReport(code));
}

export type ReportMetaResult =
  | { status: "ok"; meta: ReportMeta; report: WCLReportData }
  | { status: "not_found" }
  | { status: "private" }
  | { status: "archived" }
  /** No answer this time, such as over the rate limit. It may work on the next try. */
  | { status: "error" };
// `report` is the raw server-only WCL payload, kept alongside `meta` because
// `mapReportMeta` drops each fight's `startTime` — the announce trigger's
// fight selection (lib/discord-announce.ts pickFeaturedFight) needs it.

/**
 * Someone chose to hide the names in these, so ParseForge opens them but never
 * lists them: not in search, the sitemap, the homepage or Discord.
 */
export function isAnonymousReport(code: string): boolean {
  return code.startsWith("a:");
}

type ReportAnswer =
  | { status: "ok"; report: WCLReportData }
  | { status: "not_found" }
  | { status: "private" }
  | { status: "archived" };

/** Asks Warcraft Logs. Throws when it gives no answer, such as over its rate limit. */
async function askForReport(code: string): Promise<ReportAnswer> {
  try {
    const data = await wclQuery<{ reportData: { report: WCLReportData | null } }>(
      REPORT_META_QUERY,
      reportMetaVariables(code),
    );
    const report = data.reportData.report;
    return report ? { status: "ok", report } : { status: "not_found" };
  } catch (err) {
    if (err instanceof WCLError && (err.kind === "not_found" || err.kind === "private" || err.kind === "archived")) {
      return { status: err.kind };
    }
    throw err;
  }
}

const DAY_SEC = 24 * 60 * 60;
const MINUTE_SEC = 60;
// A log this long past its last event is not going to gain another pull.
const FINISHED_AFTER_MS = 12 * 60 * 60 * 1000;

interface SavedAnswer {
  answer: ReportAnswer;
  /** When Warcraft Logs gave it, in epoch ms. */
  askedAt: number;
}

function isFinished(report: WCLReportData, askedAt: number): boolean {
  return askedAt - report.endTime > FINISHED_AFTER_MS;
}

/**
 * The report, from Next's shared cache when that copy can be trusted.
 *
 * The sitemap lists thousands of reports and page renders are not rate limited,
 * so without this one crawl spends the Warcraft Logs quota every visitor shares.
 * Next's cache, not Redis: it has to hold when Redis is over its own quota. The
 * page and the API routes share one copy (lib/shared-cache.ts), so opening a
 * log asks for it once.
 *
 * Only a finished log is trusted for the day. One that may still be recording is
 * asked for again every minute, however many people are watching it, and its last
 * copy is used while Warcraft Logs refuses. One that was missing or private is
 * asked for each time, since the next visitor may be its uploader. The query is
 * part of the key because saved reports outlive a deploy.
 */
async function findReport(code: string): Promise<SavedAnswer> {
  const startedAt = Date.now();
  const ask = async (): Promise<SavedAnswer> => ({ answer: await askForReport(code), askedAt: Date.now() });
  let saved = await sharedCache(ask, ["report-meta", REPORT_META_QUERY, code], { revalidate: DAY_SEC })();

  if (saved.askedAt >= startedAt) return saved;
  if (saved.answer.status !== "ok") return ask();
  if (isFinished(saved.answer.report, saved.askedAt)) return saved;

  try {
    saved = await sharedCache(ask, ["report-meta", REPORT_META_QUERY, code, "recording"], {
      revalidate: MINUTE_SEC,
    })();
    // Next hands out a copy of any age while it asks for a new one. With nobody
    // watching for a while, that copy could be missing half the raid.
    if (saved.answer.status === "ok" && startedAt - saved.askedAt < 2 * MINUTE_SEC * 1000) return saved;
    return await ask();
  } catch (err) {
    console.error(`[report-meta] ${code} reload failed, using the saved copy: ${(err as Error).message}`);
    return saved;
  }
}

/**
 * The report for an API route, which answers a failure with an error rather
 * than a page. `settled` says no more pulls are coming, so what Warcraft Logs
 * says about this log can be saved (lib/saved-query.ts).
 */
export async function loadReport(code: string): Promise<{ report: WCLReportData; settled: boolean }> {
  const { answer, askedAt } = await findReport(code);
  if (answer.status !== "ok") throw new WCLError(answer.status);
  return { report: answer.report, settled: isFinished(answer.report, askedAt) };
}

/**
 * Server-side report fetch for rendering + metadata, returning a discriminated
 * result instead of throwing so the page can choose to render, noindex, or 404.
 *
 * Wrapped in React `cache()` so `generateMetadata` and the page component share
 * a single call per request; `findReport` shares it between requests.
 *
 * Has no Discord side effect by design (G-05-16): the ISR homepage
 * (`app/components/FeaturedReports.tsx`) calls this for every featured report
 * on each hourly revalidation, which is exactly why it must never announce —
 * see `announceAnalyzeRender` below for the one and only trigger.
 */
export const getReportMeta = cache(
  async (code: string): Promise<ReportMetaResult> => {
    if (!isValidReportCode(code)) return { status: "not_found" };

    try {
      const { answer } = await findReport(code);
      if (answer.status !== "ok") return answer;
      const { report } = answer;
      // Record this public report so the sitemap can surface it for crawling.
      if (!isAnonymousReport(code)) await listReport(code, report);
      return { status: "ok", meta: mapReportMeta(report), report };
    } catch (err) {
      // Transient (rate limit / timeout / upstream). Don't 404: let the client
      // retry, and let the page ask search engines to come back.
      console.error(`[report-meta] ${code} lookup failed: ${(err as Error).message}`);
      return { status: "error" };
    }
  },
);

/**
 * The one and only Discord auto-post trigger in the app (G-05-16). Called
 * only by the `/analyze/[reportCode]` page component — never from
 * `generateMetadata`, a layout, a route handler, or any other component —
 * so exactly one `after()` callback is ever scheduled per real report render.
 *
 * Awaits `connection()` before scheduling anything: `connection()` resolves
 * immediately during a real incoming request, but throws (legacy prerender)
 * or hangs (other prerenders) during a build or ISR revalidation render,
 * which is Next's own signal that the route is dynamic. That guarantees a
 * build/revalidation render can never reach the `after()` call below — no
 * try/catch here, because swallowing that throw would defeat the guarantee.
 *
 * Only a person's browser may start an announcement (D-11): once
 * `connection()` confirms this is a real request, the `user-agent` header is
 * read and classified (`@/lib/crawler-ua`). Search/AI/SEO crawlers, link
 * unfurlers (Discordbot included — an unfurl is not a person viewing the
 * report), headless browsers, command-line HTTP clients, and a missing user
 * agent all classify as `bot` and schedule nothing. Every decision — bot or
 * human — logs one `discord_announce_gate` line so the crawler share of
 * `/analyze` renders is visible in production logs (WINDOWS #28); the header
 * read happens after `connection()` so a build or ISR render still stops at
 * `connection()` first, before anything UA-related runs.
 *
 * Uses `after()` rather than a dangling promise so the serverless invocation
 * stays alive until the webhook POST settles, since the platform may
 * otherwise kill an un-awaited promise once the response has streamed. Takes
 * the raw report (not `ReportMeta`) because `pickFeaturedFight` needs each
 * fight's `startTime`, which `mapReportMeta` drops.
 *
 * `maybeAnnounceReport` never throws, so this can only reject when
 * `connection()` itself signals a non-request render.
 */
export async function announceAnalyzeRender(
  code: string,
  report: WCLReportData,
): Promise<void> {
  await connection();
  if (isAnonymousReport(code)) return;

  const requestHeaders = await headers();
  const { uaClass, bot } = classifyUserAgent(requestHeaders.get("user-agent"));
  logEvent("discord_announce_gate", { report_code: code, ua_class: uaClass, ua_bot: bot });
  if (uaClass === "bot") return;

  after(() => maybeAnnounceReport(code, report));
}
