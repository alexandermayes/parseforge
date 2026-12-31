import { NextRequest, NextResponse } from "next/server";
import { WCLError } from "@/lib/wcl-client";
import { RAID_PREP_PAGE_QUERY, RAID_PREP_QUERY } from "@/lib/wcl-queries";
import { buildRaidPrep } from "@/lib/raid-prep";
import { MAX_PREP_PULLS } from "@/lib/constants";
import { reportGameVersion } from "@/lib/game-versions";
import { flattenPlayerDetails } from "@/lib/wcl-helpers";
import { badRequest, cachedApiHandler, isValidReportCode, parseBody } from "@/lib/api-utils";
import { checkRateLimit } from "@/lib/rate-limit";
import { loadReport } from "@/lib/report-meta";
import { savedWclQuery } from "@/lib/saved-query";
import type { WCLCombatantInfoEvent, WCLFight, WCLPlayerDetails, WCLReportData } from "@/lib/wcl-types";

interface EventPage {
  data: WCLCombatantInfoEvent[];
  nextPageTimestamp: number | null;
}

interface RaidPrepResponse {
  reportData: {
    report: Pick<WCLReportData, "zone"> & {
      masterData?: { gameVersion?: number };
      playerDetails: { data: { playerDetails: Record<string, WCLPlayerDetails[]> } };
      fights: Pick<WCLFight, "id" | "encounterID">[];
      combatantInfo?: EventPage | null;
    };
  };
}

interface RaidPrepPageResponse {
  reportData: { report: { combatantInfo?: EventPage | null } };
}

// MAX_PREP_PULLS of a 40-player raid is ten pages.
const MAX_PAGES = 12;

/** How many boss pulls each raider started without a flask, food or a weapon buff. */
export async function POST(request: NextRequest) {
  const parsed = await parseBody<{ reportCode: string; fightIds: number[] }>(request, ["reportCode", "fightIds"]);
  if ("error" in parsed) return parsed.error;
  const { reportCode, fightIds } = parsed.body;

  const limited = await checkRateLimit(request, "raid-prep");
  if (limited) return limited;

  if (!isValidReportCode(reportCode)) return badRequest("Invalid report code.");
  if (!Array.isArray(fightIds) || fightIds.length === 0 || !fightIds.every((id) => Number.isInteger(id))) {
    return badRequest("Invalid fight ids — expected a list of integers.");
  }
  const wanted = [...new Set(fightIds)].sort((a, b) => a - b);
  if (wanted.length > MAX_PREP_PULLS) {
    return badRequest(`Too many pulls picked. Pick ${MAX_PREP_PULLS} or fewer.`);
  }

  // The pulls are part of the key, so a log still being recorded is counted
  // again once it has another one.
  return cachedApiHandler(request, `prep-${reportCode}-${wanted.join(",")}`, async () => {
    const { settled } = await loadReport(reportCode);
    const pulls = { code: reportCode, fightIDs: wanted };
    const first = await savedWclQuery<RaidPrepResponse>(RAID_PREP_QUERY, pulls, { settled });
    const report = first.reportData.report;
    const bossPulls = report.fights.filter((f) => f.encounterID > 0).map((f) => f.id);
    if (bossPulls.length === 0) {
      return NextResponse.json({ error: "No matching fights found" }, { status: 404 });
    }

    const events = [...(report.combatantInfo?.data ?? [])];
    let next = report.combatantInfo?.nextPageTimestamp ?? null;
    for (let page = 1; next !== null; page++) {
      // Part of the pulls would read as raiders who missed fewer buffs than they did.
      if (page >= MAX_PAGES) throw new WCLError("upstream", `raid prep needs more than ${MAX_PAGES} pages`);
      const more = await savedWclQuery<RaidPrepPageResponse>(
        RAID_PREP_PAGE_QUERY,
        { ...pulls, startTime: next },
        { settled },
      );
      const info = more.reportData.report.combatantInfo;
      events.push(...(info?.data ?? []));
      next = info?.nextPageTimestamp ?? null;
    }

    return buildRaidPrep({
      gameVersion: reportGameVersion(report),
      playerDetails: flattenPlayerDetails(report.playerDetails),
      fightIds: bossPulls,
      combatantInfoEvents: events,
    });
  });
}
