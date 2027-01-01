import type { AnalysisResult } from "@/lib/wcl-types";
import { errorMessage, postJson } from "@/lib/api-error";
import { buildSnapshot, getHistory, saveSnapshot, type AnalysisSnapshot } from "@/lib/analysis-history";
import posthog from "@/lib/analytics";
import { useEarlyRequest } from "@/lib/use-early-request";
import { useLatestRequest } from "./useLatestRequest";

export interface PlayerAnalysis {
  result: AnalysisResult;
  /** The last time this browser saw the raider on this boss in another report. */
  previous: AnalysisSnapshot | null;
}

export function usePlayerAnalysis(
  reportCode: string,
  fightId: number | null,
  sourceId: number | null,
  enabled: boolean,
) {
  const request = { url: "/api/analyze", body: { reportCode, fightId, sourceId } };
  useEarlyRequest(enabled && fightId !== null && sourceId !== null ? request : null);
  return useLatestRequest<PlayerAnalysis>(
    fightId !== null && sourceId !== null ? `player:${fightId}:${sourceId}` : null,
    enabled,
    async (signal) => {
      const result = await postJson<AnalysisResult>(request.url, request.body, signal);
      // Not from this report: looking at the same pull twice isn't progress.
      const previous =
        getHistory(result.playerName, result.encounterName).find((s) => s.reportCode !== reportCode) ?? null;
      return { result, previous };
    },
    (outcome) => {
      if ("error" in outcome) {
        posthog.capture("analysis_error", {
          report_code: reportCode,
          error: errorMessage(outcome.error),
        });
        return;
      }

      const { result: data, previous } = outcome.data;
      saveSnapshot(buildSnapshot(data, reportCode));
      posthog.capture("analysis_complete", {
        report_code: reportCode,
        player_name: data.playerName,
        player_class: data.playerClass,
        player_spec: data.playerSpec,
        player_role: data.playerRole,
        encounter: data.encounterName,
        game_version: data.gameVersion,
        dps: Math.round(data.dps.playerDps),
        percentile: data.dps.percentile,
        has_previous: previous !== null,
        // Healer-only measurement (ACC-04/OPS-01): whether the healer surface
        // is actually reaching healers and driving suggestions.
        ...(data.healer
          ? {
              overheal_percent: Math.round(data.healer.overhealPercent),
              activity_percent: Math.round(data.healer.activityPercent),
              top_overheal_percent: Math.round(data.healer.topOverhealPercent),
              suggestion_count: data.suggestions.length,
            }
          : {}),
      });
    },
  );
}
