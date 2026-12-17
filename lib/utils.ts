import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Formats a fight-relative millisecond offset as mm:ss.
 *
 * Shared by RaidOverview's death timeline (`app/components/RaidOverview.tsx`)
 * and the cast timeline (plan 02-02) so the two surfaces cannot drift apart
 * on how a fight time reads. A fight time is always relative to the fight's
 * own start, never to report start.
 */
export function formatFightTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

/** 1 -> "1st", 2 -> "2nd", 91 -> "91st", 12 -> "12th". */
export function formatOrdinal(n: number): string {
  return `${n}${ordinalSuffix(n)}`;
}

export function ordinalSuffix(n: number): string {
  const lastTwo = Math.abs(n) % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return "th";
  return ["th", "st", "nd", "rd"][lastTwo % 10] ?? "th";
}

/** Boss health left on a wipe. Warcraft Logs sends it as 0-100, e.g. 12.34 -> "12.3%". */
export function formatBossPercent(bossPercentage: number): string {
  return `${Number(bossPercentage.toFixed(1))}%`;
}

/** Warcraft Logs runs class and spec names together: "BeastMastery" -> "Beast Mastery". */
export function spacedName(name: string): string {
  return name.replace(/([a-z])([A-Z])/g, "$1 $2");
}
