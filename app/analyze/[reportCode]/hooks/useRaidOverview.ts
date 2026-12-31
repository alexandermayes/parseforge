import type { RaidOverviewResult } from "@/lib/wcl-types";
import { errorMessage, postJson } from "@/lib/api-error";
import posthog from "@/lib/analytics";
import { useEarlyRequest } from "@/lib/use-early-request";
import { useLatestRequest } from "./useLatestRequest";

export function useRaidOverview(reportCode: string, fightId: number | null, enabled: boolean) {
  const request = { url: "/api/raid-overview", body: { reportCode, fightId } };
  useEarlyRequest(enabled && fightId !== null ? request : null);
  return useLatestRequest<RaidOverviewResult>(
    fightId !== null ? `raid:${fightId}` : null,
    enabled,
    (signal) => postJson(request.url, request.body, signal),
    (outcome) => {
      if ("data" in outcome) {
        posthog.capture("raid_overview_complete", {
          report_code: reportCode,
          fight_id: fightId,
          player_count: outcome.data.players?.length,
        });
      } else {
        posthog.capture("raid_overview_error", {
          report_code: reportCode,
          error: errorMessage(outcome.error),
        });
      }
    },
  );
}
