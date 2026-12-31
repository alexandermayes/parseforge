import { useMemo, useState } from "react";
import type { ReportMeta } from "@/lib/wcl-types";
import type { CLAResult } from "@/lib/cla-types";
import { errorMessage, postJson } from "@/lib/api-error";
import type { Outcome } from "@/lib/latest-request";
import { MAX_CLA_FIGHTS } from "@/lib/constants";
import posthog from "@/lib/analytics";
import { useEarlyRequest } from "@/lib/use-early-request";
import { useLatestRequest } from "./useLatestRequest";

/**
 * The audit, for the selected pull or for every boss kill. The two are held
 * apart, so going from the kills back to the pull shows it at once.
 */
export function useCLA(
  reportCode: string,
  report: ReportMeta | undefined,
  fightId: number | null,
  enabled: boolean,
) {
  // Remembers the pull it was chosen on, so picking another pull shows that one.
  const [killsFrom, setKillsFrom] = useState<number | null>(null);
  const showingKills = killsFrom !== null && killsFrom === fightId;

  const allKills = useMemo(() => (report?.fights ?? []).filter((f) => f.kill).map((f) => f.id), [report]);
  const killIds = allKills.slice(0, MAX_CLA_FIGHTS);

  const requestFor = (fightIds: number[]) => ({ url: "/api/cla", body: { reportCode, fightIds } });
  const load = (fightIds: number[]) => (signal: AbortSignal) => {
    const { url, body } = requestFor(fightIds);
    return postJson<CLAResult>(url, body, signal);
  };
  const settled = (fightCount: number) => (outcome: Outcome<CLAResult>) => {
    if ("data" in outcome) {
      posthog.capture("cla_complete", { report_code: reportCode, fight_count: fightCount });
    } else {
      posthog.capture("cla_error", { report_code: reportCode, error: errorMessage(outcome.error) });
    }
  };

  const wantsPull = enabled && !!report && !showingKills;
  useEarlyRequest(wantsPull && fightId !== null ? requestFor([fightId]) : null);
  const pull = useLatestRequest<CLAResult>(
    fightId !== null ? `pull:${fightId}` : null,
    wantsPull,
    load(fightId === null ? [] : [fightId]),
    settled(1),
  );
  const kills = useLatestRequest<CLAResult>(
    "kills",
    enabled && showingKills && killIds.length > 1,
    load(killIds),
    settled(killIds.length),
  );

  return {
    ...(showingKills ? kills : pull),
    showingKills,
    /** How many kills the comparison covers, and how many the report has. */
    killCount: killIds.length,
    totalKills: allKills.length,
    showAllKills: () => setKillsFrom(fightId),
    showPull: () => setKillsFrom(null),
  };
}
