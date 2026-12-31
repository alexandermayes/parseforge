// D-16 spend guard: a per-member slash-command cooldown plus a server-wide
// daily cap, kept in Redis (`pf:bot:` keys via util/store.ts) — checked in
// this order so spam never spends the cap: the cooldown first, the daily cap
// second.
//
// When Redis is missing or errors, the same limits are counted in this
// process's memory instead, so a command is never run unmetered and never
// refused just because Redis is down. The bot runs as one process, so memory
// meters it as well as Redis does, except that a restart forgets the counts.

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
  | { ok: false; reason: "cooldown" | "daily_cap"; message: string };

/** The two store calls the guard makes. */
type Meter = Pick<BotStore, "setIfAbsent" | "incrementWithExpiry">;

/** Counts in this process when Redis can't. Entries expire as Redis's would. */
export function createMemoryMeter(): Meter {
  const entries = new Map<string, { count: number; expiresAt: number }>();

  const live = (key: string) => {
    const entry = entries.get(key);
    if (entry && entry.expiresAt <= Date.now()) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  };
  // Cooldown keys are per member, so drop the expired ones now and then.
  const sweep = () => {
    if (entries.size < 1000) return;
    for (const key of [...entries.keys()]) live(key);
  };

  return {
    async setIfAbsent(parts, _value, ttlMs) {
      const key = parts.join(":");
      if (live(key)) return false;
      sweep();
      entries.set(key, { count: 1, expiresAt: Date.now() + ttlMs });
      return true;
    },
    async incrementWithExpiry(parts, ttlSeconds) {
      const key = parts.join(":");
      const entry = live(key);
      if (entry) return ++entry.count;
      sweep();
      entries.set(key, { count: 1, expiresAt: Date.now() + ttlSeconds * 1000 });
      return 1;
    },
  };
}

const memoryMeter = createMemoryMeter();

async function meterCommand(
  meter: Meter,
  bucket: CommandBucket,
  input: CheckCommandAllowedInput,
): Promise<CheckCommandAllowedResult> {
  const cooldownOk = await meter.setIfAbsent(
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
  const count = await meter.incrementWithExpiry(["cap", bucket, dayKey], DAILY_CAP_TTL_SECONDS);
  if (count > dailyCapFor(bucket)) {
    logEvent("limit_hit", { bucket, scope: "daily_cap" });
    return {
      ok: false,
      reason: "daily_cap",
      message: bucket === "help" ? HELP_CAP_MESSAGE : ANALYSIS_CAP_MESSAGE,
    };
  }

  return { ok: true };
}

/**
 * The D-16 spend guard. Checked in this order so spam never spends the cap:
 * (1) a per-member cooldown (`setIfAbsent`, 10s) and (2) a server-wide daily
 * cap (`incrementWithExpiry`, keyed by UTC day). Every refusal logs
 * `limit_hit` with `bucket` and `scope`, and every fall back to memory logs
 * `limit_store_fallback` with `bucket` — never a user id (T-05.1-36).
 */
export async function checkCommandAllowed(
  input: CheckCommandAllowedInput,
  deps: CheckCommandAllowedDeps & { memory?: Meter } = {},
): Promise<CheckCommandAllowedResult> {
  const bucket = bucketForCommand(input.command);
  const store = deps.store !== undefined ? deps.store : getStore();

  if (store) {
    try {
      return await meterCommand(store, bucket, input);
    } catch {
      // Redis errored. Counted again in memory below, from that count.
    }
  }

  logEvent("limit_store_fallback", { bucket });
  return meterCommand(deps.memory ?? memoryMeter, bucket, input);
}
