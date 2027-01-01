import { useEffect } from "react";
import useSWR from "swr";
import type { ReportMeta } from "@/lib/wcl-types";
import { fetchJson } from "@/lib/api-error";
import { saveRecentReport } from "@/lib/recent-reports";
import { useEarlyRequest } from "@/lib/use-early-request";

// A failed load waits for the visitor to try again. Retrying on a timer would
// spend more of a rate limit that has already run out.
const OPTIONS = { shouldRetryOnError: false };

const fetcher = <T>(url: string) => fetchJson<T>(url);

/** `initial` is the report the server already loaded, so the page starts with it. */
export function useReportMeta(reportCode: string, initial?: ReportMeta) {
  const {
    data: report,
    error,
    isLoading,
    isValidating,
    mutate,
  } = useSWR<ReportMeta>(`/api/report/${reportCode}`, fetcher, {
    ...OPTIONS,
    fallbackData: initial,
    // The server has only just asked. Coming back to the tab still checks for new pulls.
    revalidateOnMount: !initial,
  });

  useEffect(() => {
    if (report) {
      saveRecentReport({
        code: reportCode,
        title: report.title,
        owner: report.owner,
        zone: report.zone,
        viewedAt: Date.now(),
      });
    }
  }, [report, reportCode]);

  return {
    report,
    error: report ? undefined : (error as unknown),
    loading: isLoading,
    retrying: !!error && isValidating,
    retry: () => void mutate(),
  };
}

export interface FightPlayer {
  id: number;
  name: string;
  type: string;
  icon: string;
}

/** Who was in one pull. Undefined until that is known. */
export function useFightPlayers(reportCode: string, fightId: number | null) {
  const url = fightId !== null ? `/api/report/${reportCode}/players?fightId=${fightId}` : null;
  useEarlyRequest(url ? { url } : null);
  const { data } = useSWR<{ players: FightPlayer[] }>(
    url,
    fetcher,
    // Who was in a pull doesn't change while someone is in another tab.
    { ...OPTIONS, revalidateOnFocus: false },
  );
  return data?.players;
}
