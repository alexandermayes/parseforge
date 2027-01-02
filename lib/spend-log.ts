import { after } from "next/server";

// What this server asked Warcraft Logs for and what it turned away, by lane,
// sent to PostHog so an hour's spending can be read without the server logs.
//
// It goes as one event every few minutes, not one per query: a busy hour is
// thousands of queries and only the totals get read.
//
// It also says how much of that the busiest callers took, which is how one
// script spending the hour shows up. A caller is named by a tag (`callerTag`
// in lib/caller.ts), never by an address or a member id.

/** The PostHog the browser reports to through the /ingest rewrite (next.config.ts). */
const CAPTURE_URL = "https://us.i.posthog.com/i/v0/e/";
const EVENT = "wcl_spend";
const EVERY_MS = 5 * 60_000;
const LANES = ["crawler", "search", "visitor", "supporter"] as const;
/** How many of the busiest callers are named in an event. */
const TOP_CALLERS = 3;

interface Reading {
  limitPerHour: number;
  pointsSpentThisHour: number;
  /** Epoch ms. */
  resetsAt: number;
}

interface Tally {
  /** Epoch ms of the last send, 0 before the first. */
  sentAt: number;
  /** Epoch ms the counts below start from. */
  since: number;
  /** Queries Warcraft Logs answered: lane, then query name. */
  sent: Record<string, Record<string, number>>;
  /** Queries never sent because their lane had to wait, by lane. */
  refused: Record<string, number>;
  /** By caller tag: queries answered, and queries never sent because it had had its share. */
  callers: Record<string, { sent: number; capped: number }>;
  /** How the hour stood in the latest answer. */
  reading?: Reading;
  queued: boolean;
}

// Pages and API routes each load their own copy of this module, and they are
// one server.
const shared = globalThis as typeof globalThis & { parseforgeSpendTally?: Tally };

function tally(): Tally {
  return (shared.parseforgeSpendTally ??= {
    sentAt: 0,
    since: Date.now(),
    sent: {},
    refused: {},
    callers: {},
    queued: false,
  });
}

function callerCounts(counts: Tally, caller: string) {
  return (counts.callers[caller] ??= { sent: 0, capped: 0 });
}

function projectKey(): string {
  return process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "";
}

/**
 * Counts a query Warcraft Logs answered, with what the answer said about the
 * hour. `caller` is the tag of who it was for, when that is known.
 */
export function countQuery(
  lane: string,
  query: string | undefined,
  hour: { limitPerHour: number; pointsSpentThisHour: number; pointsResetIn: number } | null,
  caller?: string,
): void {
  if (!projectKey()) return;
  const counts = tally();
  const byQuery = (counts.sent[lane] ??= {});
  const name = query ?? "unnamed";
  byQuery[name] = (byQuery[name] ?? 0) + 1;
  if (caller) callerCounts(counts, caller).sent++;
  if (hour) {
    counts.reading = {
      limitPerHour: hour.limitPerHour,
      pointsSpentThisHour: hour.pointsSpentThisHour,
      resetsAt: Date.now() + hour.pointsResetIn * 1000,
    };
  }
  sendWhenDue();
}

/** Counts a query that was never sent, because its lane had to wait. */
export function countRefusal(lane: string): void {
  if (!projectKey()) return;
  const counts = tally();
  counts.refused[lane] = (counts.refused[lane] ?? 0) + 1;
  sendWhenDue();
}

/** Counts a query that was never sent, because the caller with this tag had had its share of the hour. */
export function countCapped(caller: string): void {
  if (!projectKey()) return;
  callerCounts(tally(), caller).capped++;
  sendWhenDue();
}

function sendWhenDue(): void {
  const counts = tally();
  if (counts.queued || Date.now() - counts.sentAt < EVERY_MS) return;
  counts.queued = true;
  try {
    // Once the response is out, so every query this request makes is counted
    // and nobody waits on PostHog.
    after(send);
  } catch {
    // Not inside a request, as in a script.
    void send();
  }
}

const total = (counts: Record<string, number> = {}) => Object.values(counts).reduce((sum, n) => sum + n, 0);

async function send(): Promise<void> {
  const counts = tally();
  const now = Date.now();
  const { sent, refused, callers, since, reading } = counts;
  Object.assign(counts, { sentAt: now, since: now, sent: {}, refused: {}, callers: {}, queued: false });

  const resetIn = reading ? Math.round((reading.resetsAt - now) / 1000) : 0;
  const allSent = LANES.reduce((sum, lane) => sum + total(sent[lane]), 0);
  const busiest = Object.entries(callers)
    .map(([caller, { sent, capped }]) => ({ caller, sent, capped }))
    .sort((a, b) => b.sent + b.capped - (a.sent + a.capped));
  const topSent = Math.max(0, ...busiest.map((caller) => caller.sent));
  const properties = {
    // The server is not a person, and where it runs is not where anyone is.
    $process_person_profile: false,
    $geoip_disable: true,
    seconds: Math.round((now - since) / 1000),
    sent,
    refused,
    ...Object.fromEntries(LANES.map((lane) => [`sent_${lane}`, total(sent[lane])])),
    ...Object.fromEntries(LANES.map((lane) => [`refused_${lane}`, refused[lane] ?? 0])),
    // Queries not sent because their caller had had its share of the hour.
    capped: busiest.reduce((sum, caller) => sum + caller.capped, 0),
    callers: busiest.length,
    top: busiest.slice(0, TOP_CALLERS),
    // The most any one caller had answered, and what part of everything sent that was.
    top_sent: topSent,
    top_share: allSent ? Math.round((topSent / allSent) * 100) / 100 : 0,
    // Left out once the hour it describes is over.
    ...(reading &&
      resetIn > 0 && {
        spent: Math.round((reading.pointsSpentThisHour / reading.limitPerHour) * 1000) / 1000,
        spent_points: Math.round(reading.pointsSpentThisHour),
        limit: reading.limitPerHour,
        reset_in: resetIn,
      }),
  };

  try {
    await fetch(CAPTURE_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        api_key: projectKey(),
        event: EVENT,
        distinct_id: "parseforge-server",
        timestamp: new Date(now).toISOString(),
        properties,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // A lost count is not worth anything a visitor would notice.
  }
}
