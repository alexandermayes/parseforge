import { NextRequest, NextResponse } from "next/server";
import { wclQuery } from "@/lib/wcl-client";
import {
  RAID_OVERVIEW_QUERY,
  RAID_COMBATANT_INFO_QUERY,
  RAID_DEATH_EVENTS_QUERY,
} from "@/lib/wcl-queries";
import { buildRaidOverview, type DeathEvent, type RaidOverviewInput } from "@/lib/raid-overview-engine";
import { reportGameVersion } from "@/lib/game-versions";
import { flattenPlayerDetails } from "@/lib/wcl-helpers";
import { cachedApiHandler, parseBody, isValidReportCode, badRequest } from "@/lib/api-utils";
import { checkCallerRateLimit } from "@/lib/rate-limit";
import type {
  WCLPlayerDetails,
  WCLCombatantInfoEvent,
  WCLFight,
  WCLReportData,
} from "@/lib/wcl-types";

interface Table<T> {
  data: { entries: T[] };
}

interface RaidOverviewResponse {
  reportData: {
    report: Pick<WCLReportData, "zone"> & {
      masterData?: { gameVersion?: number };
      playerDetails: {
        data: {
          playerDetails: Record<string, WCLPlayerDetails[]>;
        };
      };
      damage?: Table<RaidOverviewInput["damageEntries"][number]>;
      healing?: Table<RaidOverviewInput["healingEntries"][number]>;
      damageTaken?: Table<RaidOverviewInput["damageTakenEntries"][number]>;
      deaths?: Table<RaidOverviewInput["deathEntries"][number]>;
      fights: WCLFight[];
    };
  };
}

interface CombatantInfoResponse {
  reportData: {
    report: {
      combatantInfo: {
        data: WCLCombatantInfoEvent[];
      };
    };
  };
}

interface DeathEventsResponse {
  reportData: {
    report: {
      deathEvents: {
        data: DeathEvent[];
      };
    };
  };
}

export async function POST(request: NextRequest) {
  const parsed = await parseBody<{ reportCode: string; fightId: number }>(
    request, ["reportCode", "fightId"]
  );
  if ("error" in parsed) return parsed.error;
  const { reportCode, fightId } = parsed.body;

  const limited = await checkCallerRateLimit(request, "raid-overview");
  if (limited) return limited;

  if (!isValidReportCode(reportCode)) return badRequest("Invalid report code.");
  if (!Number.isInteger(fightId)) {
    return badRequest("Invalid fight id — expected an integer.");
  }

  return cachedApiHandler(`rpb-${reportCode}-${fightId}`, async () => {
    const [overviewData, combatantData, deathEventsData] = await Promise.all([
      wclQuery<RaidOverviewResponse>(RAID_OVERVIEW_QUERY, {
        code: reportCode,
        fightIDs: [fightId],
      }),
      wclQuery<CombatantInfoResponse>(RAID_COMBATANT_INFO_QUERY, {
        code: reportCode,
        fightIDs: [fightId],
      }),
      wclQuery<DeathEventsResponse>(RAID_DEATH_EVENTS_QUERY, {
        code: reportCode,
        fightIDs: [fightId],
      }),
    ]);

    const report = overviewData.reportData.report;
    const fight = report.fights[0];
    if (!fight) {
      return NextResponse.json({ error: "Fight not found" }, { status: 404 });
    }

    const fightDuration = fight.endTime - fight.startTime;
    const allPlayers = flattenPlayerDetails(report.playerDetails);

    return buildRaidOverview({
      gameVersion: reportGameVersion(report),
      playerDetails: allPlayers,
      damageEntries: report.damage?.data?.entries ?? [],
      healingEntries: report.healing?.data?.entries ?? [],
      deathEntries: report.deaths?.data?.entries ?? [],
      damageTakenEntries: report.damageTaken?.data?.entries ?? [],
      combatantInfoEvents: combatantData.reportData.report.combatantInfo?.data ?? [],
      deathEvents: deathEventsData.reportData?.report?.deathEvents?.data ?? [],
      fightDuration,
      fightStartTime: fight.startTime,
      encounterName: fight.name,
    });
  });
}
