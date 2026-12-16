import { getGameVersion } from "./game-versions";
import type { ReportMeta } from "./wcl-types";

type TitledReport = Pick<ReportMeta, "title" | "zone" | "gameVersion">;

/**
 * What to call a report. Warcraft Logs titles are typed by players and often
 * junk ("??", blank), so those fall back to the raid.
 */
export function reportHeadline({ title, zone }: Pick<ReportMeta, "title" | "zone">): string {
  const trimmed = title?.trim();
  return trimmed && !/^[?\s.]+$/.test(trimmed) ? trimmed : zone;
}

/** "Tuesday clear — WoW Forever Raid Analysis" */
export function reportPageTitle(report: TitledReport): string {
  const headline = reportHeadline(report);
  const { label } = getGameVersion(report.gameVersion);
  // A dungeon report has no raid name, so its zone already is the game's name.
  return headline === label ? `${label} Log Analysis` : `${headline} — ${label} Raid Analysis`;
}

/** "Tuesday clear in Hyjal Summit", without repeating a raid that is already the headline. */
export function reportSubject(report: TitledReport): string {
  const headline = reportHeadline(report);
  return headline === report.zone ? headline : `${headline} in ${report.zone}`;
}
