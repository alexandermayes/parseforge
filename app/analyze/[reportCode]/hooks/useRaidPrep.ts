import { useMemo, useState } from "react";
import posthog from "@/lib/analytics";
import { errorMessage, postJson } from "@/lib/api-error";
import { MAX_PREP_PULLS } from "@/lib/constants";
import type { RaidPrepResult } from "@/lib/raid-prep";
import type { ReportMeta } from "@/lib/wcl-types";
import { useLatestRequest } from "./useLatestRequest";

/**
 * Missing buffs over every boss pull in the log. Nothing is asked for until
 * someone wants it. After that it belongs to the log, not to the pull on
 * screen, so it stays while they look at other pulls.
 */
export function useRaidPrep(reportCode: string, report: ReportMeta | undefined, enabled: boolean) {
  const [asked, setAsked] = useState(false);
  const allPulls = useMemo(() => (report?.fights ?? []).map((f) => f.id), [report]);
  const pullIds = allPulls.slice(0, MAX_PREP_PULLS);

  const { data, error, loading, run } = useLatestRequest<RaidPrepResult>(
    pullIds.length > 1 ? `prep:${pullIds.join(",")}` : null,
    enabled && asked,
    (signal) => postJson("/api/raid-prep", { reportCode, fightIds: pullIds }, signal),
    (outcome) => {
      if ("data" in outcome) {
        posthog.capture("raid_prep_complete", {
          report_code: reportCode,
          pull_count: outcome.data.pulls,
          raider_count: outcome.data.raiders.length,
        });
      } else {
        posthog.capture("raid_prep_error", { report_code: reportCode, error: errorMessage(outcome.error) });
      }
    },
  );

  return {
    data,
    error,
    loading,
    retry: run,
    check: () => setAsked(true),
    /** How many pulls the count covers, and how many the log has. */
    pullCount: pullIds.length,
    totalPulls: allPulls.length,
  };
}
