import { NextRequest, NextResponse } from "next/server";
import { cachedApiHandler, parseBody, isValidReportCode, badRequest } from "@/lib/api-utils";
import { checkCallerRateLimit } from "@/lib/rate-limit";
import { loadReport } from "@/lib/report-meta";
import { savedWclQuery } from "@/lib/saved-query";
import {
  PLAYER_FULL_DATA_QUERY,
  PLAYER_FULL_DATA_QUERY_HEALING,
  ENCOUNTER_RANKINGS_QUERY,
  ENCOUNTER_META_QUERY,
} from "@/lib/wcl-queries";
import { buildAnalysisResult } from "@/lib/analysis-engine";
import { fetchTopPlayers } from "@/lib/wcl-fetchers";
import { TOP_PLAYERS_TO_FETCH } from "@/lib/constants";
import { getGameData } from "@/lib/game-data";
import { reportGameVersion } from "@/lib/game-versions";
import {
  findRankPercent,
  flattenPlayerDetails,
  parsePlayerSpec,
  playerRole as raidRole,
  type WCLReportRankings,
} from "@/lib/wcl-helpers";
import {
  AnalyzeRequest,
  WCLRankingsData,
  WCLPlayerDetails,
  WCLDamageEntry,
  WCLBuffEntry,
  WCLCastEntry,
  WCLFight,
  WCLCombatantInfoEvent,
  WCLGearItem,
  WCLReportData,
  HealerTableRow,
  HealerComparison,
} from "@/lib/wcl-types";
import { computeHealerMetrics, averageTopHealerMetrics } from "@/lib/healer-metrics";

interface PlayerFullDataResponse {
  reportData: {
    report: {
      playerDetails: {
        data: {
          playerDetails: Record<string, WCLPlayerDetails[]>;
        };
      };
      // Percentiles, plus the partition that scopes comparisons to a phase
      rankings?: WCLReportRankings;
      damage?: { data: { entries: WCLDamageEntry[] } };
      healing?: { data: { entries: WCLDamageEntry[] } };
      // Un-scoped per-player Healing row (sourceID omitted) — the only shape
      // carrying player-level activeTime alongside overheal (README.md A3).
      // Present only on the healer query variant.
      healingByPlayer?: { data: { entries: HealerTableRow[] } };
      buffs: { data: { auras: WCLBuffEntry[] } };
      casts: { data: { entries: WCLCastEntry[] } };
      combatantInfo: { data: WCLCombatantInfoEvent[] };
      fights: WCLFight[];
    };
  };
}

interface EncounterMetaResponse {
  reportData: {
    report: Pick<WCLReportData, "zone"> & {
      masterData?: { gameVersion?: number };
      fights: Array<{ id: number; encounterID: number; name: string }>;
    };
  };
}

interface RankingsResponse {
  worldData: {
    encounter: {
      characterRankings: WCLRankingsData;
    };
  };
}

// Warcraft Logs ranks a kill some time after it is uploaded, and some kills it
// never ranks. After this long, a missing percentile is not on its way.
const RANKED_WITHIN_MS = 3 * 24 * 60 * 60 * 1000;

export async function POST(request: NextRequest) {
  const parsed = await parseBody<AnalyzeRequest>(
    request, ["reportCode", "fightId", "sourceId"]
  );
  if ("error" in parsed) return parsed.error;
  const { reportCode, fightId, sourceId } = parsed.body;

  const limited = await checkCallerRateLimit(request, "analyze");
  if (limited) return limited;

  // Validate before building the cache key / querying WCL. Number.isInteger
  // rejects non-numbers too, and 0 stays valid (fight/source slots are 0-indexed).
  if (!isValidReportCode(reportCode)) return badRequest("Invalid report code.");
  if (!Number.isInteger(fightId) || !Number.isInteger(sourceId)) {
    return badRequest("Invalid fight or source id — expected integers.");
  }

  return cachedApiHandler(request, `analyze-${reportCode}-${fightId}-${sourceId}`, async () => {
    // Step 1: We need player details first to detect role, so fetch with DPS query initially
    // and re-fetch with healing query if needed
    const { report: log, settled } = await loadReport(reportCode);
    const pull = { code: reportCode, fightIDs: [fightId] };
    const raider = log.masterData.actors.find((a) => a.id === sourceId);
    const mayStillBeRanked =
      !!log.fights.find((f) => f.id === fightId)?.kill && Date.now() - log.endTime < RANKED_WITHIN_MS;
    // Saving a kill before it is ranked would hide its percentile for a day.
    const complete = (data: PlayerFullDataResponse) =>
      !mayStillBeRanked ||
      (!!raider &&
        findRankPercent(data.reportData.report.rankings, fightId, {
          name: raider.name,
          className: raider.subType,
        }) !== null);

    const [playerData, metaData] = await Promise.all([
      savedWclQuery<PlayerFullDataResponse>(
        PLAYER_FULL_DATA_QUERY,
        { ...pull, sourceID: sourceId },
        { settled, complete },
      ),
      // Which boss and which game, read from the log itself: results are cached
      // for everyone, so they must not depend on what one caller sent.
      savedWclQuery<EncounterMetaResponse>(ENCOUNTER_META_QUERY, pull, { settled }),
    ]);

    const report = playerData.reportData.report;
    const fight = report.fights[0];
    if (!fight) {
      return NextResponse.json({ error: "Fight not found" }, { status: 404 });
    }

    const fightDuration = fight.endTime - fight.startTime;

    // Find player in details
    const allPlayers = flattenPlayerDetails(report.playerDetails);
    const player = allPlayers.find((p) => p.id === sourceId);
    if (!player) {
      return NextResponse.json({ error: "Player not found in fight" }, { status: 404 });
    }

    const playerClass = player.type;
    const playerSpec = parsePlayerSpec(player);

    const playerRole = raidRole(player) === "Healer" ? "healer" as const : "dps" as const;

    const meta = metaData.reportData.report;
    const gameVersion = reportGameVersion(meta);
    const { encounterID, name: encounterName } = meta.fights[0] ?? {};
    if (!encounterID) {
      return NextResponse.json(
        { error: "Could not determine encounter ID" },
        { status: 400 }
      );
    }

    // If healer, re-fetch with healing query to get Healing table instead of DamageDone
    let throughputEntries: WCLDamageEntry[];
    let buffEntries: WCLBuffEntry[];
    let castEntries: WCLCastEntry[];
    let combatantInfoData: PlayerFullDataResponse["reportData"]["report"];
    // Un-scoped per-player Healing row for this player (healer path only) —
    // the only input computeHealerMetrics accepts (README.md A3).
    let healerRow: HealerTableRow | undefined;

    if (playerRole === "healer") {
      const healerData = await savedWclQuery<PlayerFullDataResponse>(
        PLAYER_FULL_DATA_QUERY_HEALING,
        { ...pull, sourceID: sourceId },
        { settled, complete },
      );
      const healReport = healerData.reportData.report;
      throughputEntries = healReport.healing?.data?.entries ?? [];
      buffEntries = healReport.buffs?.data?.auras ?? [];
      castEntries = healReport.casts?.data?.entries ?? [];
      combatantInfoData = healReport;
      healerRow = healReport.healingByPlayer?.data?.entries?.find((e) => e.id === sourceId);
    } else {
      throughputEntries = report.damage?.data?.entries ?? [];
      buffEntries = report.buffs?.data?.auras ?? [];
      castEntries = report.casts?.data?.entries ?? [];
      combatantInfoData = report;
    }

    // Extract gear and talents from CombatantInfo events, then enhance with names from playerDetails
    const combatantInfoEvent = combatantInfoData.combatantInfo?.data?.[0];
    const detailsGear = player.combatantInfo?.gear ?? [];
    // Build a map by item ID for reliable matching (array index can differ between APIs)
    const detailsGearById = new Map<number, WCLGearItem>();
    for (const item of detailsGear) {
      if (item && item.id > 0) {
        detailsGearById.set(item.id, item);
      }
    }
    const { gemNames, gemStats } = getGameData(gameVersion);
    const playerGear: WCLGearItem[] = (combatantInfoEvent?.gear ?? []).map((g, i) => {
      // Null/empty entries in the sparse gear array → skip with placeholder
      if (!g || g.id === 0) {
        return { id: 0, slot: i, quality: 0, icon: "", itemLevel: 0 } as WCLGearItem;
      }
      // playerDetails gear has item names; CombatantInfo events have enchants/gems/ilvl
      // Match by item ID for reliable enchant/gem name resolution
      const detailItem = detailsGearById.get(g.id);
      return {
        id: g.id,
        slot: i,
        quality: g.quality,
        icon: g.icon,
        name: detailItem?.name ?? undefined,
        itemLevel: g.itemLevel,
        permanentEnchant: g.permanentEnchant,
        permanentEnchantName: detailItem?.permanentEnchantName ?? undefined,
        temporaryEnchant: g.temporaryEnchant,
        temporaryEnchantName: detailItem?.temporaryEnchantName ?? undefined,
        gems: g.gems?.filter((gem) => gem.id >= 20000).map((gem) => {
          const detailGem = detailItem?.gems?.find((dg) => dg.id === gem.id);
          return {
            ...gem,
            name: detailGem?.name ?? gemStats.get(gem.id)?.name ?? gemNames.get(gem.id),
          };
        }),
        setID: g.setID,
      };
    }).filter((g) => g.id > 0);
    const detailsTalents = player.combatantInfo?.talents ?? [];
    const playerTalents = (combatantInfoEvent?.talents ?? []).map((t, i) => ({
      name: detailsTalents[i]?.name ?? "",
      guid: t.id,
      type: 0,
      abilityIcon: t.icon,
      points: detailsTalents[i]?.points ?? 1,
    }));
    // Note: playerTalent names may be empty — they get backfilled from rankings data below

    const totalDamage = throughputEntries.reduce((s, e) => s + e.total, 0);

    // Step 2: Get encounter rankings for this class/spec
    // Scope rankings to the report's own partition (raid phase). Without it,
    // WCL falls back to the zone's default partition, which can compare an
    // earlier-phase log against later-phase-geared top parses (inflated DPS).
    const fightPartition = report.rankings?.data?.find(
      (r) => r.fightID === fightId
    )?.partition ?? report.rankings?.data?.[0]?.partition;

    let rankingsData: WCLRankingsData;
    let hasRankings = true;
    try {
      const rankingsResponse = await savedWclQuery<RankingsResponse>(
        ENCOUNTER_RANKINGS_QUERY,
        {
          encounterID: encounterID,
          className: playerClass,
          specName: playerSpec,
          metric: playerRole === "healer" ? "hps" : "dps",
          partition: typeof fightPartition === "number" ? fightPartition : null,
        },
        {
          settled: true,
          // A boss that just opened has nobody ranked yet.
          complete: (data) => (data.worldData.encounter?.characterRankings?.rankings?.length ?? 0) > 0,
        },
      );
      rankingsData = rankingsResponse.worldData.encounter.characterRankings;
    } catch (err) {
      console.error("Rankings fetch error:", err);
      rankingsData = { page: 1, hasMorePages: false, count: 0, rankings: [] };
      hasRankings = false;
    }

    // Step 3: Fetch top N players in parallel
    const { players: topPlayersData, complete: hasTopPlayers } = await fetchTopPlayers(
      rankingsData.rankings,
      TOP_PLAYERS_TO_FETCH,
      playerRole,
    );

    // Backfill empty talent names from rankings data
    const talentNameMap = new Map<number, string>();
    for (const r of rankingsData.rankings) {
      for (const t of r.talents ?? []) {
        if (t.name && !talentNameMap.has(t.id)) {
          talentNameMap.set(t.id, t.name);
        }
      }
    }
    for (const t of playerTalents) {
      if (!t.name && talentNameMap.has(t.guid)) {
        t.name = talentNameMap.get(t.guid)!;
      }
    }

    // Healer-only: effective HPS, overheal percent and healing uptime vs the
    // same three metrics averaged across the top-ranked healers of this spec.
    // Built from the single shared helper (D-08) so this can never disagree
    // with the raid overview's Healer Breakdown panel for the same fight.
    let healerComparison: HealerComparison | undefined;
    if (playerRole === "healer") {
      const playerMetrics = computeHealerMetrics(healerRow, fightDuration);
      const topMetrics = topPlayersData.map((tp) =>
        computeHealerMetrics(tp.healerRow, tp.duration)
      );
      const topAverage = averageTopHealerMetrics(topMetrics);
      healerComparison = {
        effectiveHps: playerMetrics.effectiveHps,
        overhealPercent: playerMetrics.overhealPercent,
        activityPercent: playerMetrics.activityPercent,
        topOverhealPercent: topAverage.overhealPercent,
        topActivityPercent: topAverage.activityPercent,
        topSampleCount: topAverage.sampleCount,
        hasHealing: playerMetrics.hasHealing,
      };
    }

    // Step 4: Build analysis
    const result = buildAnalysisResult({
      gameVersion,
      playerName: player.name,
      playerClass,
      playerSpec,
      playerRole,
      encounterName: encounterName ?? "Unknown",
      rankPercent: findRankPercent(combatantInfoData.rankings, fightId, {
        name: player.name,
        className: playerClass,
      }),
      playerInfo: combatantInfoEvent,
      fightDuration,
      playerTotalDamage: totalDamage,
      playerGear,
      playerTalents,
      playerDamageTable: throughputEntries,
      playerBuffTable: buffEntries,
      playerCastTable: castEntries,
      topPlayersData,
      rankings: rankingsData.rankings,
      healerComparison,
    });

    // Without its top parses this is half an answer. Saving it would hand it to
    // the next visitor, who may be a supporter with lookups left.
    return hasRankings && hasTopPlayers ? result : NextResponse.json(result);
  });
}
