import type { ReportMeta } from "./wcl-types";
import { formatBossPercent, formatFightTime, spacedName } from "./utils";

// A raid in words, for the summary under each report. It says only what the
// log shows: which bosses died and on which pull, what didn't, where the time
// went, and who came. Pull numbers count tries at one boss by name, the way
// describePull numbers them in the list right below these sentences.

type RecapReport = Pick<ReportMeta, "fights"> & { players: readonly { type: string }[] };

interface BossRecap {
  name: string;
  pulls: number;
  /** Which pull killed it, or null when none did. */
  killPull: number | null;
  /** How long the killing pull took. */
  killMs: number;
  /** The lowest percentage a wipe left it at. Null when no wipe says. */
  bestWipe: number | null;
}

export function formatDuration(ms: number): string {
  const totalMin = Math.round(ms / 60_000);
  if (totalMin < 60) return `${totalMin}m`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/** Every boss in the log, in the order the raid first pulled them. */
function recapBosses(fights: ReportMeta["fights"]): BossRecap[] {
  const bosses = new Map<string, BossRecap>();
  for (const fight of fights) {
    let boss = bosses.get(fight.name);
    if (!boss) {
      boss = { name: fight.name, pulls: 0, killPull: null, killMs: 0, bestWipe: null };
      bosses.set(fight.name, boss);
    }
    boss.pulls++;
    if (fight.kill) {
      // Only the first kill. A second one is a farm, not another try.
      if (boss.killPull === null) {
        boss.killPull = boss.pulls;
        boss.killMs = fight.duration;
      }
    } else if (fight.bossPercentage > 0) {
      boss.bestWipe = Math.min(boss.bestWipe ?? Infinity, fight.bossPercentage);
    }
  }
  return [...bosses.values()];
}

// Warcraft Logs' number for Mythic+. It logs the whole dungeon as one pull under
// the dungeon's name, so there is no boss to say anything about.
const MYTHIC_PLUS = 10;

/** "A", "A and B", "A, B and C". */
function list(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** A wipe at 0.01% would round to "0%", which reads as a kill. */
function wipePercent(percent: number): string {
  return percent < 0.1 ? "under 0.1%" : formatBossPercent(percent);
}

/** "at 9.2%", or "under 0.1%". */
function atPercent(percent: number): string {
  const text = wipePercent(percent);
  return text.startsWith("under") ? text : `at ${text}`;
}

function pullCount(n: number): string {
  return n === 1 ? "1 pull" : `${n} pulls`;
}

/** Bosses that took more than one pull to kill, the most pulls first, then in log order. */
function describeHardKills(kills: readonly BossRecap[]): string[] {
  const hard = kills.filter((b) => b.killPull! > 1).sort((a, b) => b.killPull! - a.killPull!);
  if (hard.length === 0) return [];

  const [hardest, ...others] = hard;
  const tied = others.filter((b) => b.killPull === hardest.killPull);
  const sentences: string[] = [];

  if (tied.length > 0) {
    sentences.push(`${list([hardest, ...tied].map((b) => b.name))} took ${pullCount(hardest.killPull!)} each.`);
  } else if (hardest.bestWipe !== null) {
    sentences.push(
      hardest.killPull === 2
        ? `${hardest.name} took 2 pulls, after a wipe ${atPercent(hardest.bestWipe)}.`
        : `${hardest.name} took ${pullCount(hardest.killPull!)}; its closest wipe was ${atPercent(hardest.bestWipe)}.`,
    );
  } else {
    sentences.push(`${hardest.name} took ${pullCount(hardest.killPull!)}.`);
  }

  const rest = others.filter((b) => b.killPull !== hardest.killPull);
  if (rest.length > 3) {
    sentences.push(`${rest.length} others took more than one.`);
  } else if (rest.length > 0) {
    // Same count together: "A took 3, and B and C took 2 each." Not list(): its
    // "and" would run into the names'.
    const groups = [...new Set(rest.map((b) => b.killPull!))].map((n) => {
      const names = rest.filter((b) => b.killPull === n).map((b) => b.name);
      return `${list(names)} took ${n}${names.length > 1 ? " each" : ""}`;
    });
    const last = groups.pop()!;
    sentences.push(groups.length > 0 ? `${groups.join(", ")}, and ${last}.` : `${last}.`);
  }
  return sentences;
}

/** Bosses still up at the end of the log. */
function describeUnkilled(bosses: readonly BossRecap[]): string[] {
  const up = bosses.filter((b) => b.killPull === null);
  if (up.length > 2) {
    const reached = up.filter((b) => b.bestWipe !== null).sort((a, b) => a.bestWipe! - b.bestWipe!);
    return reached.length > 0
      ? [
          `The closest ${up.length < bosses.length ? "of the rest " : ""}was ${reached[0].name}, down to ${wipePercent(reached[0].bestWipe!)}.`,
        ]
      : [];
  }
  return up.map((b) => {
    const wipe = b.bestWipe;
    if (b.pulls === 1) return `${b.name} got one pull${wipe === null ? "" : `, a wipe ${atPercent(wipe)}`}.`;
    const closest = wipe === null ? "" : `; the closest try got it to ${wipePercent(wipe)}`;
    return `${b.name} didn't go down in ${pullCount(b.pulls)}${closest}.`;
  });
}

function describeBosses(bosses: readonly BossRecap[], fights: ReportMeta["fights"]): string[] {
  const kills = bosses.filter((b) => b.killPull !== null);
  const total = bosses.length;

  // One boss, so there is nothing to count.
  if (total === 1) {
    const [boss] = bosses;
    if (boss.killPull === null) return describeUnkilled(bosses);
    if (boss.killPull === 1) return [`${boss.name} went down on the first pull, in ${formatFightTime(boss.killMs)}.`];
    return describeHardKills(kills);
  }

  const first = kills.filter((b) => b.killPull === 1).length;
  const firstTry = `${first === 1 ? "one" : first} of them on the first pull`;
  const all = total === 2 ? "Both bosses" : `All ${total} bosses`;
  const sentences: string[] = [];
  if (kills.length === 0) {
    sentences.push(total === 2 ? "Neither boss went down." : `None of the ${total} bosses went down.`);
  } else if (kills.length === total) {
    if (first === total) sentences.push(`${all} went down on the first pull.`);
    else if (first > 0) sentences.push(`${all} went down, ${firstTry}.`);
    else sentences.push(`${all} went down.`);
  } else {
    const down = `${kills.length} of ${total} bosses went down`;
    if (first === kills.length) sentences.push(`${down}, ${kills.length === 1 ? "on" : "all on"} the first pull.`);
    else if (first > 0) sentences.push(`${down}, ${firstTry}.`);
    else sentences.push(`${down}.`);
  }

  sentences.push(...describeHardKills(kills), ...describeUnkilled(bosses));

  if (kills.length >= 3) {
    const byTime = [...kills].sort((a, b) => b.killMs - a.killMs);
    const longest = byTime[0];
    const quickest = byTime[byTime.length - 1];
    if (longest.killMs > quickest.killMs) {
      sentences.push(
        `The longest kill was ${longest.name} at ${formatFightTime(longest.killMs)}, and the quickest ${quickest.name} at ${formatFightTime(quickest.killMs)}.`,
      );
    }
  }

  const wipes = fights.filter((f) => !f.kill);
  const wipeMs = wipes.reduce((sum, f) => sum + (f.duration || 0), 0);
  const combatMs = fights.reduce((sum, f) => sum + (f.duration || 0), 0);
  if (kills.length > 0 && wipes.length >= 3 && Math.round(wipeMs / 60_000) > 0) {
    sentences.push(`Wipes took ${formatDuration(wipeMs)} of the ${formatDuration(combatMs)} in combat.`);
  }
  return sentences;
}

/** "11 raiders came: 3 Paladins, 2 Warriors, 1 Rogue and 1 Mage." */
function describeRoster(players: RecapReport["players"]): string | null {
  const counts = new Map<string, number>();
  for (const { type } of players) {
    if (type && type !== "Unknown") counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  if (counts.size === 0) return null;
  const known = [...counts.values()].reduce((sum, n) => sum + n, 0);
  // Array.sort is stable, so classes with the same count keep the log's order.
  const classes = [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([type, n]) => `${n} ${spacedName(type)}${n === 1 ? "" : "s"}`);
  const others = players.length - known;
  if (others > 0) classes.push(`${others} the log doesn't name a class for`);
  return `${players.length === 1 ? "1 raider" : `${players.length} raiders`} came: ${list(classes)}.`;
}

/**
 * What a reader would want told about this raid, as short sentences in two
 * groups: the bosses, then the roster. Empty for a log with no boss pulls, and
 * for dungeon runs.
 */
export function describeRaid(report: RecapReport): { bosses: string[]; roster: string | null } {
  const bosses = recapBosses(report.fights);
  if (bosses.length === 0 || report.fights.some((f) => f.difficulty === MYTHIC_PLUS)) return { bosses: [], roster: null };
  return { bosses: describeBosses(bosses, report.fights), roster: describeRoster(report.players) };
}
