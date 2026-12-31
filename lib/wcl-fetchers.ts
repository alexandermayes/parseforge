import { savedWclQuery } from "./saved-query";
import { WCLError } from "./wcl-client";
import {
  TOP_PLAYER_DATA_QUERY,
  TOP_PLAYER_DATA_QUERY_HEALING,
  REPORT_ACTORS_QUERY,
} from "./wcl-queries";
import type {
  WCLPlayerDetails,
  WCLDamageEntry,
  WCLBuffEntry,
  WCLCastEntry,
  WCLCombatantInfoEvent,
  WCLFight,
  WCLRanking,
  TopPlayerFullData,
  HealerTableRow,
} from "./wcl-types";

interface TopPlayerDataResponse {
  reportData: {
    report: {
      playerDetails: {
        data: {
          playerDetails: Record<string, WCLPlayerDetails[]>;
        };
      };
      damage?: { data: { entries: WCLDamageEntry[] } };
      healing?: { data: { entries: WCLDamageEntry[] } };
      // Un-scoped per-player Healing row (sourceID omitted) — the only shape
      // carrying player-level activeTime alongside overheal (README.md A3).
      // Present only when the healer query variant is used.
      healingByPlayer?: { data: { entries: HealerTableRow[] } };
      buffs: { data: { auras: WCLBuffEntry[] } };
      casts: { data: { entries: WCLCastEntry[] } };
      combatantInfo?: { data: WCLCombatantInfoEvent[] };
      fights: WCLFight[];
    };
  };
}

interface ReportActorsResponse {
  reportData: {
    report: {
      masterData: {
        actors: Array<{ id: number; name: string; type: string }>;
      };
    };
  };
}

export interface TopPlayers {
  players: TopPlayerFullData[];
  /** False when a lookup failed that could work later. */
  complete: boolean;
}

/** Warcraft Logs answered, and will answer the same tomorrow. */
function isFinalAnswer(err: unknown): boolean {
  return err instanceof WCLError && ["not_found", "private", "archived"].includes(err.kind);
}

/**
 * Fetch full data for the top N ranked players in parallel.
 * Groups actor lookups by report code to minimize queries.
 */
export async function fetchTopPlayers(
  rankings: WCLRanking[],
  count: number,
  role: "dps" | "healer",
): Promise<TopPlayers> {
  const topRankings = rankings.slice(0, count);
  if (topRankings.length === 0) return { players: [], complete: true };
  let complete = true;

  try {
    // Group by report code to minimize actor lookups
    const reportCodes = [...new Set(topRankings.map((r) => r.report.code))];

    // Fetch actors for each unique report in parallel
    const actorResults = await Promise.all(
      reportCodes.map((code) =>
        savedWclQuery<ReportActorsResponse>(REPORT_ACTORS_QUERY, { code }, { settled: true })
          .then((res) => ({ code, actors: res.reportData.report.masterData?.actors ?? [] }))
          .catch((err: unknown) => {
            if (!isFinalAnswer(err)) complete = false;
            return { code, actors: [] as Array<{ id: number; name: string; type: string }> };
          })
      )
    );

    const actorsByReport = new Map(actorResults.map((r) => [r.code, r.actors]));

    const topPlayerQuery = role === "healer"
      ? TOP_PLAYER_DATA_QUERY_HEALING
      : TOP_PLAYER_DATA_QUERY;

    // Fetch full data for each top player in parallel
    const fetchResults = await Promise.all(
      topRankings.map(async (ranking) => {
        try {
          const actors = actorsByReport.get(ranking.report.code) ?? [];
          const actor = actors.find((a) => a.name === ranking.name);
          if (!actor) return null;

          const data = await savedWclQuery<TopPlayerDataResponse>(
            topPlayerQuery,
            {
              code: ranking.report.code,
              fightIDs: [ranking.report.fightID],
              sourceID: actor.id,
            },
            { settled: true },
          );

          const topReport = data.reportData.report;
          const topFight = topReport.fights[0];
          const duration = topFight
            ? topFight.endTime - topFight.startTime
            : ranking.duration;

          const throughput = role === "healer"
            ? (topReport.healing?.data?.entries ?? [])
            : (topReport.damage?.data?.entries ?? []);

          // Healer path only: the un-scoped healingByPlayer table already ran
          // as part of this same request (no extra round trip) — find this
          // top player's own row by the actor id already resolved above.
          const healerRow = role === "healer"
            ? topReport.healingByPlayer?.data?.entries?.find((e) => e.id === actor.id)
            : undefined;

          return {
            name: ranking.name,
            ranking,
            duration,
            throughputEntries: throughput,
            buffEntries: topReport.buffs?.data?.auras ?? [],
            castEntries: topReport.casts?.data?.entries ?? [],
            combatantInfo: topReport.combatantInfo?.data?.[0],
            healerRow,
          } as TopPlayerFullData;
        } catch (err) {
          console.error(`Top player fetch error for ${ranking.name}:`, err);
          if (!isFinalAnswer(err)) complete = false;
          return null;
        }
      })
    );

    return { players: fetchResults.filter((r): r is TopPlayerFullData => r !== null), complete };
  } catch (err) {
    console.error("Top players data fetch error:", err);
    return { players: [], complete: false };
  }
}
