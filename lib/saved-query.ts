// Warcraft Logs answers, saved where every visitor can use them.
//
// Everyone shares one Warcraft Logs key and its hourly points. One analysis is
// about nine queries, and seven of those are the leaderboard and the top
// players' pulls, which are the same for every raider of that spec on that
// boss. Asking for them again each time ran the points out half an hour after
// every reset, and then nothing loaded until the next one.
//
// Next's cache, not Redis (lib/kv-cache.ts): it has to hold when Redis is over
// its own quota. Next skips a saved query inside another `unstable_cache`, so
// don't wrap a function that uses this in one.

import { unstable_cache } from "next/cache";
import { ANALYSIS_CACHE_TTL } from "./constants";
import { wclQuery, WCLError } from "./wcl-client";

const HOUR_SEC = 60 * 60;
const DAY_SEC = 24 * HOUR_SEC;
const PERIODS_AN_HOUR = (HOUR_SEC * 1000) / ANALYSIS_CACHE_TTL;

interface SaveOptions<T> {
  /**
   * Nothing will change the answer in a hurry: a finished log, a leaderboard,
   * a top player's pull. Kept for a day, then served once more while Next asks
   * again. Anything else is asked for again every ten minutes.
   */
  settled: boolean;
  /** A settled answer that fails this is used, but not saved for the day. */
  complete?: (answer: T) => boolean;
}

class Incomplete extends Error {
  constructor(readonly answer: unknown) {
    super("Warcraft Logs doesn't have the whole answer yet");
  }
}

/** Warcraft Logs didn't answer, which says nothing about the log. */
function gaveNoAnswer(err: unknown): boolean {
  return err instanceof WCLError && ["rate_limited", "timeout", "upstream"].includes(err.kind);
}

/** `wclQuery`, sharing the answer between visitors and servers. */
export async function savedWclQuery<T>(
  query: string,
  variables: Record<string, unknown>,
  { settled, complete = () => true }: SaveOptions<T>,
): Promise<T> {
  // The loader's own source is part of Next's key, so every read and write of
  // an answer has to go through this one.
  const saved = (period: string, load: () => Promise<T>) =>
    unstable_cache(async () => load(), ["wcl", query, JSON.stringify(variables), period], {
      revalidate: settled ? DAY_SEC : HOUR_SEC,
    })();
  const ask = async () => {
    const answer = await wclQuery<T>(query, variables);
    if (settled && !complete(answer)) throw new Incomplete(answer);
    return answer;
  };

  const now = Math.floor(Date.now() / ANALYSIS_CACHE_TTL);
  try {
    return await saved(settled ? "settled" : String(now), ask);
  } catch (err) {
    if (err instanceof Incomplete) return err.answer as T;
    if (settled || !gaveNoAnswer(err)) throw err;

    // Once the hour's points are gone Warcraft Logs refuses everything until
    // they come back, so the last answer from within the hour beats an error.
    const refuse = async () => {
      throw err;
    };
    for (let ago = 1; ago < PERIODS_AN_HOUR; ago++) {
      const older = await saved(String(now - ago), refuse).catch(() => null);
      if (older !== null) return older;
    }
    throw err;
  }
}
