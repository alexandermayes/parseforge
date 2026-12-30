import { NextRequest, NextResponse } from "next/server";
import { wclQuery } from "@/lib/wcl-client";
import {
  REPORT_META_QUERY,
  reportMetaVariables,
  RAID_COMBATANT_INFO_QUERY,
  buildCLABuffUptimeQuery,
} from "@/lib/wcl-queries";
import { buildCLAResult, type CLAEngineInput } from "@/lib/cla-engine";
import { MAX_CLA_FIGHTS } from "@/lib/constants";
import { reportGameVersion } from "@/lib/game-versions";
import { flattenPlayerDetails } from "@/lib/wcl-helpers";
import { mapPool } from "@/lib/async-pool";
import { cachedApiHandler, parseBody, isValidReportCode, badRequest } from "@/lib/api-utils";
import { checkRateLimit } from "@/lib/rate-limit";
import type { CLAFightMeta } from "@/lib/cla-types";
import type {
  WCLPlayerDetails,
  WCLCombatantInfoEvent,
  WCLFight,
  WCLReportData,
  WCLBuffEntry,
} from "@/lib/wcl-types";

const BATCH_SIZE = 12; // max players per buff query
const FIGHT_CONCURRENCY = 3; // max fights fetched at once (caps WCL fan-out)

interface ReportMetaResponse {
  reportData: {
    report: WCLReportData;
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

interface BuffBatchResponse {
  reportData: {
    report: Record<string, { data: { auras: WCLBuffEntry[] } }>;
  };
}

export async function POST(request: NextRequest) {
  const parsed = await parseBody<{ reportCode: string; fightIds: number[] }>(
    request, ["reportCode", "fightIds"]
  );
  if ("error" in parsed) return parsed.error;
  const { reportCode, fightIds } = parsed.body;

  const limited = await checkRateLimit(request, "cla");
  if (limited) return limited;

  // Validate BEFORE any use. A non-array `fightIds` (e.g. "abc") would otherwise
  // throw on .length/.filter → unhandled 500; non-integer or unbounded lists
  // pollute the cache key and can fan out into the shared WCL budget.
  if (!isValidReportCode(reportCode)) return badRequest("Invalid report code.");
  if (!Array.isArray(fightIds) || fightIds.length === 0) {
    return NextResponse.json({ error: "No fights specified" }, { status: 400 });
  }
  if (!fightIds.every((id) => Number.isInteger(id))) {
    return badRequest("Invalid fight id — expected integers.");
  }
  // Dedupe (collapses accidental repeats) then cap: each fight fans out to
  // multiple WCL queries, so an unbounded list could drain the daily budget.
  const uniqueFightIds = [...new Set(fightIds)];
  if (uniqueFightIds.length > MAX_CLA_FIGHTS) {
    return badRequest(
      `Too many pulls picked. Pick ${MAX_CLA_FIGHTS} or fewer.`,
    );
  }

  // Sort a copy numerically — sort() is in-place and lexicographic, which would
  // mutate the caller's array and order [2,10] as "10,2".
  const cacheFightIds = [...uniqueFightIds].sort((a, b) => a - b);
  return cachedApiHandler(`cla-${reportCode}-${cacheFightIds.join(",")}`, async () => {
    // Step 1: Fetch report metadata (fights + players)
    const metaData = await wclQuery<ReportMetaResponse>(REPORT_META_QUERY, reportMetaVariables(reportCode));
    const report = metaData.reportData.report;

    // Filter to requested fights (deduped + capped set)
    const selectedFights = report.fights.filter((f) => uniqueFightIds.includes(f.id));
    if (selectedFights.length === 0) {
      return NextResponse.json({ error: "No matching fights found" }, { status: 404 });
    }

    const fightMetas: CLAFightMeta[] = selectedFights.map((f) => ({
      id: f.id,
      name: f.name,
      duration: f.endTime - f.startTime,
    }));

    const playerIds = report.masterData.actors
      .filter((a) => a.type === "Player")
      .map((a) => a.id);

    // Step 2: Per fight — fetch buff uptime (batched) + CombatantInfo in parallel
    const buffData: Record<number, Record<number, WCLBuffEntry[]>> = {};
    const combatantData: Record<number, WCLCombatantInfoEvent[]> = {};

    // We need playerDetails from one of the fights to get spec info
    // Fetch it alongside the first fight's data
    interface PlayerDetailsResponse {
      reportData: {
        report: {
          playerDetails: {
            data: {
              playerDetails: Record<string, WCLPlayerDetails[]>;
            };
          };
        };
      };
    }

    const playerDetailsQuery = `
      query CLAPlayerDetails($code: String!, $fightIDs: [Int!]!) {
        reportData {
          report(code: $code) {
            playerDetails(fightIDs: $fightIDs)
          }
        }
      }
    `;

    // Fetch player details using all fight IDs
    const playerDetailsPromise = wclQuery<PlayerDetailsResponse>(
      playerDetailsQuery,
      { code: reportCode, fightIDs: uniqueFightIds }
    );

    // Per-fight: buff queries (batched) + combatant info. Capped at
    // FIGHT_CONCURRENCY fights in flight so a multi-boss audit doesn't fire
    // fights × (batches + 1) WCL queries simultaneously (~30+ for a full clear).
    const processFight = async (fight: WCLFight) => {
      // Only who was in this pull: a log can name hundreds it just walked past.
      const inPull = new Set(fight.friendlyPlayers ?? []);
      const sourceIds = inPull.size > 0 ? playerIds.filter((id) => inPull.has(id)) : playerIds;
      const batches: number[][] = [];
      for (let i = 0; i < sourceIds.length; i += BATCH_SIZE) {
        batches.push(sourceIds.slice(i, i + BATCH_SIZE));
      }

      const buffPromises = batches.map((batch) =>
        wclQuery<BuffBatchResponse>(buildCLABuffUptimeQuery(batch), {
          code: reportCode,
          fightIDs: [fight.id],
        })
      );

      const combatantPromise = wclQuery<CombatantInfoResponse>(
        RAID_COMBATANT_INFO_QUERY,
        { code: reportCode, fightIDs: [fight.id] }
      );

      const [buffResults, combatantResult] = await Promise.all([
        Promise.all(buffPromises),
        combatantPromise,
      ]);

      // Merge buff results
      const fightBuffs: Record<number, WCLBuffEntry[]> = {};
      for (const buffResult of buffResults) {
        const reportData = buffResult.reportData.report;
        for (const [key, value] of Object.entries(reportData)) {
          if (!key.startsWith("buffs_")) continue;
          const sid = parseInt(key.replace("buffs_", ""), 10);
          fightBuffs[sid] = value?.data?.auras ?? [];
        }
      }

      buffData[fight.id] = fightBuffs;
      combatantData[fight.id] =
        combatantResult.reportData.report.combatantInfo?.data ?? [];
    };

    const [playerDetailsResult] = await Promise.all([
      playerDetailsPromise,
      mapPool(selectedFights, FIGHT_CONCURRENCY, processFight),
    ]);

    const allPlayers = flattenPlayerDetails(
      playerDetailsResult.reportData?.report?.playerDetails
    );

    // Step 3: Build CLA result
    const engineInput: CLAEngineInput = {
      gameVersion: reportGameVersion(report),
      playerDetails: allPlayers,
      fights: fightMetas,
      buffData,
      combatantData,
    };

    return buildCLAResult(engineInput);
  });
}
