import { useCallback } from "react";
import type { CastTimelineResult } from "@/lib/wcl-types";
import { errorMessage, postJson } from "@/lib/api-error";
import posthog from "@/lib/analytics";
import { useLatestRequest } from "./useLatestRequest";

/** Asks for nothing until the timeline is open: it is the costliest request here (D-01). */
export function useTimeline(
  reportCode: string,
  fightId: number | null,
  sourceId: number | null,
  open: boolean,
) {
  const timeline = useLatestRequest<CastTimelineResult>(
    fightId !== null && sourceId !== null ? `timeline:${fightId}:${sourceId}` : null,
    open,
    (signal) => postJson("/api/timeline", { reportCode, fightId, sourceId }, signal),
    (outcome) => {
      if ("data" in outcome) {
        posthog.capture("timeline_viewed", {
          report_code: reportCode,
          fight_id: fightId,
          source_id: sourceId,
          cast_count: outcome.data.castCount,
          truncated: outcome.data.truncated,
        });
      } else {
        posthog.capture("timeline_error", {
          report_code: reportCode,
          fight_id: fightId,
          source_id: sourceId,
          error: errorMessage(outcome.error),
        });
      }
    },
  );

  // Once per filter click. Filtering happens in the browser with nothing
  // fetched, so it is a separate interaction from the two above.
  const captureFilterUsed = useCallback(
    (abilityCount: number, hiddenCount: number) => {
      posthog.capture("timeline_filter_used", {
        report_code: reportCode,
        fight_id: fightId,
        ability_count: abilityCount,
        hidden_count: hiddenCount,
      });
    },
    [reportCode, fightId],
  );

  return { ...timeline, captureFilterUsed };
}
