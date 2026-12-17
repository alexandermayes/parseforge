import type { ReportFight } from "../types.js";
import { sanitizeForPublic } from "../util/sanitize.js";

export type FightPickReason = "last_kill" | "last_pull";

export interface FightPick {
  fight: ReportFight;
  reason: FightPickReason;
}

/**
 * Resolves "the member did not name a fight" to a concrete fight.
 *
 * The shared URL parser deliberately leaves fightId undefined for `fight=last`
 * (it sets `lastFight`, which the bot ignores), so a bare report link and `#fight=last` both land here. WCL's own
 * "last" can be a wipe, and scoring a wipe against top-ranked kill parses
 * produces a wrong recommendation (CR-01 in the 05.1 code review). So this
 * prefers the highest-id fight with `kill === true`, and only falls back to
 * the highest-id fight overall when the report has no kills. WCL fight ids
 * increase chronologically, so highest id means latest. Selection is by id,
 * not array position, and never sorts or mutates the input.
 *
 * Returns null for an empty list so callers keep their "no boss encounters"
 * reply.
 */
export function pickDefaultFight(fights: readonly ReportFight[]): FightPick | null {
  let lastKill: ReportFight | null = null;
  let lastPull: ReportFight | null = null;

  for (const fight of fights) {
    if (lastPull === null || fight.id > lastPull.id) lastPull = fight;
    if (fight.kill === true && (lastKill === null || fight.id > lastKill.id)) {
      lastKill = fight;
    }
  }

  if (lastKill !== null) return { fight: lastKill, reason: "last_kill" };
  if (lastPull !== null) return { fight: lastPull, reason: "last_pull" };
  return null;
}

/**
 * One-line, italic reply note disclosing which fight the bot chose and why.
 * Every reply that relied on `pickDefaultFight` carries it (including error
 * replies), so a member always knows which pull they are looking at. The fight
 * name comes from WCL report data and lands in public message `content`
 * (unlike embed text, `content` can ping), so it goes through
 * `sanitizeForPublic` first.
 */
export function describeFightPick(pick: FightPick): string {
  const name = sanitizeForPublic(pick.fight.name).replace(/\s+/g, " ");
  const hint = "Add `#fight=N` to the link to score a different pull.";
  if (pick.reason === "last_kill") {
    return `*Scored the last kill: ${name} (fight ${pick.fight.id}). ${hint}*`;
  }
  return `*No kills in this report — scored the last pull: ${name} (fight ${pick.fight.id}). ${hint}*`;
}
