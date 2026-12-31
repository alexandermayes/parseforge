import { formatBossPercent, formatFightTime } from "./utils";

export interface Pull {
  id: number;
  name: string;
  /** Which boss, by its number on Warcraft Logs. */
  encounterID: number;
  kill: boolean;
  bossPercentage: number;
  duration: number;
}

/** "Kill", or "Wipe at 34%" when the log says how far the raid got. */
export function outcomeText(pull: Pick<Pull, "kill" | "bossPercentage">): string {
  if (pull.kill) return "Kill";
  return pull.bossPercentage > 0 ? `Wipe at ${formatBossPercent(pull.bossPercentage)}` : "Wipe";
}

/** Which try at the boss this was, or null when there was only one. */
export function pullNumber(pulls: readonly Pull[], id: number): number | null {
  const pull = pulls.find((p) => p.id === id);
  if (!pull) return null;
  const tries = pulls.filter((p) => p.name === pull.name);
  return tries.length > 1 ? tries.indexOf(pull) + 1 : null;
}

/** "Pull 2 · Wipe at 34% · 4:12", enough to tell apart every try at one boss. */
export function describePull(pulls: readonly Pull[], pull: Pull): string {
  const number = pullNumber(pulls, pull.id);
  return [number !== null ? `Pull ${number}` : null, outcomeText(pull), formatFightTime(pull.duration)]
    .filter(Boolean)
    .join(" · ");
}
