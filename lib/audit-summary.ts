import type { CLAConsumableRow, CLAPlayerResult, CLAResult } from "./cla-types";
import { getGameVersion } from "./game-versions";

/** One raider and how much of their gear needs work. */
export interface AuditRaider {
  sourceId: number;
  name: string;
  className: string;
  /** Missing enchants, empty sockets and wrong gems. A note isn't counted. */
  toFix: number;
}

export interface AuditSummary {
  /** Everyone in the audited pulls, worst first. */
  raiders: AuditRaider[];
  /** How many of them have something to fix. Null when the log has no gear in it. */
  needFixes: number | null;
  noFlask: number;
  noFood: number;
}

/** On more than one kill, going without on any of them counts. */
function wentWithout(player: CLAPlayerResult, had: (c: CLAConsumableRow) => boolean): boolean {
  return player.fightData.some(({ consumables }) => !had(consumables));
}

/** What the audit opens on: how many raiders have something to fix, and who. */
export function auditSummary({ players, gameVersion }: Pick<CLAResult, "players" | "gameVersion">): AuditSummary {
  const { splitsElixirs } = getGameVersion(gameVersion);
  // Where elixirs come in pairs, one on its own doesn't count.
  const hadFlask = (c: CLAConsumableRow) =>
    c.flask.present || (splitsElixirs ? c.battleElixir.present && c.guardianElixir.present : c.elixirs.length > 0);

  const present = players.filter((p) => p.fightData.length > 0);
  const raiders = present
    .map(({ sourceId, name, className, gearIssues }) => ({
      sourceId,
      name,
      className,
      toFix: gearIssues.filter((issue) => issue.severity !== "info").length,
    }))
    .sort((a, b) => b.toFix - a.toFix || a.name.localeCompare(b.name));
  const hasGear = present.some((p) => p.gearSnapshot.some((slot) => slot.itemId > 0));

  return {
    raiders,
    needFixes: hasGear ? raiders.filter((r) => r.toFix > 0).length : null,
    noFlask: present.filter((p) => wentWithout(p, hadFlask)).length,
    noFood: present.filter((p) => wentWithout(p, (c) => c.food.present)).length,
  };
}
