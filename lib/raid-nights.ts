// ─── Raid nights ─────────────────────────────────────────────────────────
// A guild's logs, grouped into the nights they were raided. Several raiders
// often log the same night, so each night names one log to forge, the busiest,
// and keeps the rest beside it.

import { reportGameVersion, type GameVersionId } from "./game-versions";
import type { LogsSite } from "./guild-links";
import { formatBossPercent } from "./utils";

export interface GuildBoss {
  encounterID: number;
  name: string;
  kill: boolean;
  pulls: number;
  /** The boss's health left on the closest wipe, 0 to 100. Null once it died, or when the log doesn't say. */
  bestPercent: number | null;
}

export interface GuildLog {
  code: string;
  title: string;
  /** Null on a log with no raid in it. */
  zone: string | null;
  gameVersion: GameVersionId;
  startTime: number;
  endTime: number;
  owner: string;
  pulls: number;
  kills: number;
  /** In the order the raid first pulled them. */
  bosses: GuildBoss[];
}

export interface RaidNight {
  startTime: number;
  endTime: number;
  /** The log with the most boss pulls in it: the one to forge. */
  main: GuildLog;
  /** Logs of the same night by other raiders. */
  others: GuildLog[];
}

export interface RawFight {
  id: number;
  encounterID: number;
  name: string;
  kill: boolean | null;
  bossPercentage: number | null;
  startTime: number;
  endTime: number;
}

export interface RawReport {
  code: string;
  title: string;
  startTime: number;
  endTime: number;
  visibility?: string;
  owner?: { name: string } | null;
  zone?: { id: number; name: string; expansion?: { id: number } | null } | null;
  fights?: RawFight[] | null;
}

/** Logs that start this close together are the same raid night, whoever logged them. */
export const NIGHT_GAP_MS = 6 * 60 * 60 * 1000;

export function toGuildLog(report: RawReport, site: LogsSite): GuildLog {
  const pulls = (report.fights ?? []).filter((f) => f.encounterID > 0);
  const bosses = new Map<number, GuildBoss>();
  for (const f of pulls) {
    const boss = bosses.get(f.encounterID) ?? {
      encounterID: f.encounterID,
      name: f.name,
      kill: false,
      pulls: 0,
      bestPercent: null,
    };
    boss.pulls += 1;
    if (f.kill) {
      boss.kill = true;
      boss.bestPercent = null;
    } else if (!boss.kill && f.bossPercentage != null && f.bossPercentage > 0) {
      boss.bestPercent = Math.min(boss.bestPercent ?? 100, f.bossPercentage);
    }
    bosses.set(f.encounterID, boss);
  }

  const zone = report.zone ?? null;
  const gameVersion: GameVersionId =
    site === "forever"
      ? "forever"
      : reportGameVersion({ zone: zone && { name: zone.name, expansion: zone.expansion ?? undefined } });

  return {
    code: report.code,
    title: report.title,
    zone: zone?.name ?? null,
    gameVersion,
    startTime: report.startTime,
    endTime: report.endTime,
    owner: report.owner?.name ?? "Unknown",
    pulls: pulls.length,
    kills: pulls.filter((f) => f.kill).length,
    bosses: [...bosses.values()],
  };
}

/** Busiest first: most boss pulls, then most kills, then the longest. */
function busier(a: GuildLog, b: GuildLog): number {
  return b.pulls - a.pulls || b.kills - a.kills || b.endTime - b.startTime - (a.endTime - a.startTime);
}

/**
 * Newest night first. Grouping goes by the gap between start times, not by
 * calendar day, so a raid that runs past midnight stays one night in every time
 * zone, and the server never needs to know the reader's.
 */
export function groupRaidNights(logs: readonly GuildLog[]): RaidNight[] {
  const sorted = [...logs].sort((a, b) => b.startTime - a.startTime);
  const groups: GuildLog[][] = [];
  for (const log of sorted) {
    const current = groups.at(-1);
    const earliest = current?.at(-1);
    if (current && earliest && earliest.startTime - log.startTime <= NIGHT_GAP_MS) current.push(log);
    else groups.push([log]);
  }
  return groups.map((group) => {
    const [main, ...others] = [...group].sort(busier);
    return {
      startTime: Math.min(...group.map((l) => l.startTime)),
      endTime: Math.max(...group.map((l) => l.endTime)),
      main,
      others,
    };
  });
}

// ─── In words ────────────────────────────────────────────────────────────

/** 45m, 3h, 3h 12m. */
export function formatLength(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60_000));
  if (totalMin < 60) return `${totalMin}m`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function count(n: number, one: string): string {
  return `${n} ${n === 1 ? one : `${one}s`}`;
}

/** "7 kills · 4 wipes · 3h 12m". A log without bosses says so, which isn't the same as no kills. */
export function logFacts(log: GuildLog): string {
  const length = formatLength(log.endTime - log.startTime);
  if (log.pulls === 0) return `No boss pulls · ${length}`;
  const wipes = log.pulls - log.kills;
  return [log.kills > 0 ? count(log.kills, "kill") : "No kills", wipes > 0 ? count(wipes, "wipe") : null, length]
    .filter(Boolean)
    .join(" · ");
}

/** "Kill", "Kill · 3 pulls", "Wipe at 38.4%", "Best wipe 12.5% · 4 pulls", "2 wipes", in the report's words. */
export function bossOutcome(boss: GuildBoss): string {
  const pulls = boss.pulls > 1 ? ` · ${count(boss.pulls, "pull")}` : "";
  if (boss.kill) return `Kill${pulls}`;
  if (boss.bestPercent === null) return count(boss.pulls, "wipe");
  const percent = formatBossPercent(boss.bestPercent);
  return boss.pulls > 1 ? `Best wipe ${percent}${pulls}` : `Wipe at ${percent}`;
}

/** Only logs anyone may open. Unlisted, private and anonymous ones never appear on a guild page. */
export function listableReports(reports: readonly RawReport[]): RawReport[] {
  return reports.filter(
    (r) => (r.visibility === undefined || r.visibility === "public") && !r.code.startsWith("a:"),
  );
}
