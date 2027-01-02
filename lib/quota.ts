import { AsyncLocalStorage } from "node:async_hooks";
import { callerHasToWait, callerOf, callerTag, noteCallerQuery } from "./caller";
import { CALLER_QUERIES_PER_HOUR, SUPPORTER_RATE_MULTIPLIER } from "./constants";
import { classifyUserAgent, isSearchEngine } from "./crawler-ua";
import { logEvent } from "./observability";
import { parseRateLimitData } from "./rankings/budget";
import { isAuthenticatedBotRequest } from "./rate-limit";
import { countCapped, countQuery, countRefusal } from "./spend-log";
import { isSupporterRequest } from "./supporter";
import { supporterTierOn } from "./supporter-config";

// Who may spend the hour's Warcraft Logs points.
//
// Every visitor shares one hourly quota, and a crawler walking the sitemap can
// empty it in minutes. So a request runs in a lane, and each lane has its own
// rule for when it may spend:
//
//   crawler    never. It is answered from what is already saved, or not at all.
//   search     a search engine reading a report page. It may look the report
//              up, but only with points the hour is not on course to use.
//   visitor    the whole hour, less what is kept back for supporters.
//   supporter  the whole hour.
//
// What has been spent comes from Warcraft Logs' own answers and stays in this
// server's memory. Points only go up until the hour resets, so an old figure
// is never too high, and nothing here depends on Redis.
//
// Inside a lane, no one caller gets the whole hour either: lib/caller.ts.

export type Lane = "crawler" | "search" | "visitor" | "supporter";

interface Asker {
  lane: Lane;
  /** Who is asking, when the request says (lib/caller.ts). */
  caller?: string;
}

const askers = new AsyncLocalStorage<Asker>();

/**
 * Runs `work` with its Warcraft Logs requests counted against `lane`, and
 * against `caller`'s share of the hour when there is one.
 */
export function inLane<T>(lane: Lane, work: () => T, caller?: string): T {
  return askers.run({ lane, caller }, work);
}

/** Runs `work` for whoever sent `headers`: in their lane, on their share of the hour. */
export function forRequest<T>(headers: Headers, work: () => T, asking: "page" | "data" = "data"): T {
  return inLane(laneFor(headers, asking), work, callerOf(headers));
}

function currentLane(): Lane {
  return askers.getStore()?.lane ?? "visitor";
}

/** Whether this request is a crawler's, which no amount of waiting gets an answer. */
export function inCrawlerLane(): boolean {
  return currentLane() === "crawler";
}

/**
 * The lane a request belongs in, by who sent it and what for. "page" is a
 * report page being read; everything else, the API included, is "data".
 */
export function laneFor(headers: Headers, asking: "page" | "data" = "data"): Lane {
  if (isSupporterRequest(headers)) return "supporter";
  // The Discord bot is an HTTP client too, but it asks on a member's behalf.
  if (isAuthenticatedBotRequest(headers)) return "visitor";
  const userAgent = headers.get("user-agent");
  if (classifyUserAgent(userAgent).uaClass !== "bot") return "visitor";
  // A search engine lists a report only while it can read the page, and the
  // page takes one lookup. What its renderer then asks the API for is a whole
  // analysis, which takes many and is not what gets a page listed.
  return asking === "page" && isSearchEngine(userAgent) ? "search" : "crawler";
}

interface Hour {
  /** From 0 to 1. */
  spent: number;
  /** Epoch ms. */
  resetsAt: number;
}

const HOUR_S = 3600;

// The most of an hour's points search engines can have a hand in using. It is
// let out evenly as the hour passes: none at the start, half by the half hour.
// They spend only while the whole hour's spending is under that line, so a busy
// hour gives them nothing and visitors always keep the rest.
const SEARCH_SHARE = 0.3;

/** How much of the hour has gone by, from 0 to 1. */
function elapsed({ resetsAt }: Hour): number {
  return Math.min(1, Math.max(0, 1 - (resetsAt - Date.now()) / (HOUR_S * 1000)));
}

/** How much of the hour's points may be spent with a lane still going ahead, from 0 to 1. */
function ceiling(lane: Lane, hour: Hour): number {
  if (lane === "crawler") return 0;
  if (lane === "search") return SEARCH_SHARE * elapsed(hour);
  // Nothing is kept back until there can be supporters to keep it for.
  return lane === "visitor" && supporterTierOn() ? 0.9 : 1;
}

// Next gives pages and API routes each their own copy of this module. They
// spend from the same hour, so what is known about it belongs to the process.
const shared = globalThis as typeof globalThis & { parseforgeQuotaHour?: Hour };

// Two readings of the same reset differ by the time each answer took.
const SAME_RESET_MS = 60_000;

/** Asked for along with every query, so each answer says how the hour stands. */
export const QUOTA_FIELDS = "rateLimitData { limitPerHour pointsSpentThisHour pointsResetIn }";

/** Takes in the `rateLimitData` that came back with `query`. */
export function noteQuota(raw: unknown, query: string): void {
  const name = /query (\w+)/.exec(query)?.[1];
  const data = parseRateLimitData(raw);
  const caller = askers.getStore()?.caller;
  if (caller) noteCallerQuery(caller);
  countQuery(currentLane(), name, data, caller && callerTag(caller));
  if (!data) return;

  const spent = data.pointsSpentThisHour / data.limitPerHour;
  const resetsAt = Date.now() + data.pointsResetIn * 1000;
  // Answers can arrive out of order, so within the hour the highest one stands.
  const known = shared.parseforgeQuotaHour;
  const sameHour = known && Math.abs(known.resetsAt - resetsAt) < SAME_RESET_MS;
  shared.parseforgeQuotaHour = { spent: sameHour ? Math.max(known.spent, spent) : spent, resetsAt };

  logEvent("wcl_points", {
    query: name,
    lane: currentLane(),
    spent: Math.round(data.pointsSpentThisHour),
    limit: data.limitPerHour,
    reset_in: data.pointsResetIn,
  });
}

function secondsLeft({ resetsAt }: Hour): number | null {
  const seconds = Math.ceil((resetsAt - Date.now()) / 1000);
  return seconds > 0 ? seconds : null;
}

function waitFor(lane: Lane, hour: Hour | undefined): number | null {
  const left = hour ? secondsLeft(hour) : null;
  // Turned away whatever is known about the hour, so a server that has just
  // started cannot be talked into spending.
  if (lane === "crawler") return left ?? HOUR_S;
  // Nothing is known, or only about an hour that is over. Asking is how this
  // server finds out.
  if (!hour || left === null) return null;

  const limit = ceiling(lane, hour);
  if (limit === 1 || hour.spent < limit) return null;
  if (lane !== "search") return left;
  // Their line keeps rising, so they may be let in again before the reset.
  const reachedAt = hour.spent / SEARCH_SHARE;
  return reachedAt >= 1 ? left : Math.max(1, Math.ceil((reachedAt - elapsed(hour)) * HOUR_S));
}

/** How long this request's lane has to wait, in seconds. Null when it can go ahead. */
export function laneWait(): number | null {
  const lane = currentLane();
  const hour = shared.parseforgeQuotaHour;
  const wait = waitFor(lane, hour);
  if (wait === null) return null;
  countRefusal(lane);
  logEvent("wcl_lane_paused", { lane, spent: hour && Math.round(hour.spent * 100) / 100, wait });
  return wait;
}

/**
 * How long this request's caller has to wait, in seconds, having had its share
 * of the hour's queries. Null when it can go ahead.
 */
export function callerWait(): number | null {
  const asker = askers.getStore();
  if (!asker?.caller) return null;
  const allowance = CALLER_QUERIES_PER_HOUR * (asker.lane === "supporter" ? SUPPORTER_RATE_MULTIPLIER : 1);
  const wait = callerHasToWait(asker.caller, allowance);
  if (wait === null) return null;
  countCapped(callerTag(asker.caller));
  logEvent("wcl_caller_paused", { lane: asker.lane, wait });
  return wait;
}

/** Whether a supporter would have been answered where this request has to wait. */
export function supportersPass(): boolean {
  const hour = shared.parseforgeQuotaHour;
  return (
    currentLane() === "visitor" &&
    hour !== undefined &&
    hour.spent >= ceiling("visitor", hour) &&
    hour.spent < ceiling("supporter", hour) &&
    secondsLeft(hour) !== null
  );
}

/** How long until the points come back, if they are what ran out. */
export function quotaWait(): number | null {
  const hour = shared.parseforgeQuotaHour;
  return hour && hour.spent >= 0.95 ? secondsLeft(hour) : null;
}
