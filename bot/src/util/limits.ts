// D-16 spend guard: a durable per-member slash-command cooldown plus a
// server-wide daily cap, both backed by Redis (`pf:bot:` keys via
// util/store.ts) — checked in this order so spam never spends the cap: the
// cooldown first, the daily cap second. A null store or any store error
// fails CLOSED (`unavailable`) — a metered command never runs unmetered.

import { getStore, type BotStore } from "./store.js";
import { logEvent } from "./log.js";

/** Per-member slash-command cooldown (D-16). */
export const COMMAND_COOLDOWN_MS = 10_000;

const DEFAULT_ANALYSIS_DAILY_CAP = 200;
const DEFAULT_HELP_DAILY_CAP = 100;
// 26 hours — comfortably outlives any single UTC day's key so the counter
// self-cleans without a sweeper, while never bleeding into the next day's key.
const DAILY_CAP_TTL_SECONDS = 26 * 60 * 60;

export type CommandBucket = "analysis" | "help";

const COOLDOWN_MESSAGE = "Give it a few seconds between commands and try again.";
const ANALYSIS_CAP_MESSAGE =
  "ParseForge's Discord has used today's /analyze and /raid limit. Try again tomorrow, open the report at https://parseforge.gg, or ask in #log-review.";
const HELP_CAP_MESSAGE =
  "That's today's /help limit for the server. Try again tomorrow, or ask in #log-review.";
const UNAVAILABLE_MESSAGE =
  "That command is unavailable right now — try again in a few minutes.";

/** Maps a slash-command name to its spend-guard bucket: analyze/raid share "analysis", help gets its own. */
function bucketForCommand(command: string): CommandBucket {
  return command === "help" ? "help" : "analysis";
}

/**
 * Reads the daily cap for `bucket` from its env var at call time (never
 * cached), falling back to the default on a missing or non-positive value.
 */
export function dailyCapFor(bucket: CommandBucket): number {
  const raw = bucket === "help" ? process.env.HELP_DAILY_CAP : process.env.ANALYSIS_DAILY_CAP;
  const fallback = bucket === "help" ? DEFAULT_HELP_DAILY_CAP : DEFAULT_ANALYSIS_DAILY_CAP;
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

/** `YYYY-MM-DD` in UTC — the daily cap's key suffix, so a new UTC day always starts the counter at 1. */
export function utcDayKey(now: Date): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export interface CheckCommandAllowedInput {
  command: string;
  userId: string;
  /** The analysis cap doesn't apply to them, and their commands don't use it up. */
  supporter?: boolean;
  now: Date;
}

export interface CheckCommandAllowedDeps {
  store?: BotStore | null;
}

export type CheckCommandAllowedResult =
  | { ok: true }
  | { ok: false; reason: "cooldown" | "daily_cap" | "unavailable"; message: string };

/**
 * The D-16 spend guard. Checked in this order so spam never spends the cap:
 * (1) a per-member cooldown (`setIfAbsent`, 10s) and (2) a server-wide daily
 * cap (`incrementWithExpiry`, keyed by UTC day). Every refusal logs
 * `limit_hit` with `bucket` and `scope` — never a user id (T-05.1-36).
 */
export async function checkCommandAllowed(
  input: CheckCommandAllowedInput,
  deps: CheckCommandAllowedDeps = {},
): Promise<CheckCommandAllowedResult> {
  const bucket = bucketForCommand(input.command);
  const store = deps.store !== undefined ? deps.store : getStore();

  if (!store) {
    logEvent("limit_hit", { bucket, scope: "unavailable" });
    return { ok: false, reason: "unavailable", message: UNAVAILABLE_MESSAGE };
  }

  try {
    const cooldownOk = await store.setIfAbsent(
      ["cooldown", "command", input.userId],
      "1",
      COMMAND_COOLDOWN_MS,
    );
    if (!cooldownOk) {
      logEvent("limit_hit", { bucket, scope: "cooldown" });
      return { ok: false, reason: "cooldown", message: COOLDOWN_MESSAGE };
    }

    if (input.supporter && bucket === "analysis") return { ok: true };

    const dayKey = utcDayKey(input.now);
    const count = await store.incrementWithExpiry(["cap", bucket, dayKey], DAILY_CAP_TTL_SECONDS);
    const cap = dailyCapFor(bucket);
    if (count > cap) {
      logEvent("limit_hit", { bucket, scope: "daily_cap" });
      return {
        ok: false,
        reason: "daily_cap",
        message: bucket === "help" ? HELP_CAP_MESSAGE : ANALYSIS_CAP_MESSAGE,
      };
    }

    return { ok: true };
  } catch {
    // Redis errored mid-check — fail closed rather than let the command run
    // unmetered (D-16).
    logEvent("limit_hit", { bucket, scope: "unavailable" });
    return { ok: false, reason: "unavailable", message: UNAVAILABLE_MESSAGE };
  }
}
