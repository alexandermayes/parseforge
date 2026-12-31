import { AsyncLocalStorage } from "node:async_hooks";
import { classifyUserAgent } from "./crawler-ua";
import { logEvent } from "./observability";
import { parseRateLimitData } from "./rankings/budget";
import { isAuthenticatedBotRequest } from "./rate-limit";
import { isSupporterRequest } from "./supporter";
import { supporterTierOn } from "./supporter-config";

// Who may spend the last of the hour's Warcraft Logs points.
//
// Every visitor shares one hourly quota, and a crawler walking the sitemap can
// empty it in minutes. So a request runs in a lane, and each lane stops at its
// own share of the hour.
//
// What has been spent comes from Warcraft Logs' own answers and stays in this
// server's memory. Points only go up until the hour resets, so an old figure
// is never too high, and nothing here depends on Redis.

export type Lane = "crawler" | "visitor" | "supporter";

const lanes = new AsyncLocalStorage<Lane>();

/** Runs `work` with its Warcraft Logs requests counted against `lane`. */
export function inLane<T>(lane: Lane, work: () => T): T {
  return lanes.run(lane, work);
}

function currentLane(): Lane {
  return lanes.getStore() ?? "visitor";
}

/** The share of the hour's points a lane may use, from 0 to 1. */
function ceiling(lane: Lane): number {
  if (lane === "crawler") return 0.7;
  // Nothing is kept back until there can be supporters to keep it for.
  return lane === "visitor" && supporterTierOn() ? 0.9 : 1;
}

/** The lane a request belongs in, by who sent it. */
export function laneFor(headers: Headers): Lane {
  if (isSupporterRequest(headers)) return "supporter";
  // The Discord bot is an HTTP client too, but it asks on a member's behalf.
  if (isAuthenticatedBotRequest(headers)) return "visitor";
  return classifyUserAgent(headers.get("user-agent")).uaClass === "bot" ? "crawler" : "visitor";
}

interface Hour {
  /** From 0 to 1. */
  spent: number;
  /** Epoch ms. */
  resetsAt: number;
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
  const data = parseRateLimitData(raw);
  if (!data) return;

  const spent = data.pointsSpentThisHour / data.limitPerHour;
  const resetsAt = Date.now() + data.pointsResetIn * 1000;
  // Answers can arrive out of order, so within the hour the highest one stands.
  const known = shared.parseforgeQuotaHour;
  const sameHour = known && Math.abs(known.resetsAt - resetsAt) < SAME_RESET_MS;
  shared.parseforgeQuotaHour = { spent: sameHour ? Math.max(known.spent, spent) : spent, resetsAt };

  logEvent("wcl_points", {
    query: /query (\w+)/.exec(query)?.[1],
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

/** How long this request's lane has to wait, in seconds. Null when it can go ahead. */
export function laneWait(): number | null {
  const lane = currentLane();
  const limit = ceiling(lane);
  const hour = shared.parseforgeQuotaHour;
  if (!hour || limit === 1 || hour.spent < limit) return null;
  const wait = secondsLeft(hour);
  if (wait !== null) logEvent("wcl_lane_paused", { lane, spent: Math.round(hour.spent * 100) / 100, wait });
  return wait;
}

/** Whether a supporter would have been answered where this request has to wait. */
export function supportersPass(): boolean {
  const hour = shared.parseforgeQuotaHour;
  return (
    currentLane() === "visitor" &&
    hour !== undefined &&
    hour.spent >= ceiling("visitor") &&
    hour.spent < ceiling("supporter") &&
    secondsLeft(hour) !== null
  );
}

/** How long until the points come back, if they are what ran out. */
export function quotaWait(): number | null {
  const hour = shared.parseforgeQuotaHour;
  return hour && hour.spent >= 0.95 ? secondsLeft(hour) : null;
}
