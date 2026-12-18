import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LatestRequest, type Outcome } from "@/lib/latest-request";

export interface LatestRequestResult<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
  /** Asks again for the same thing: both Refresh and the retry after an error. */
  run: () => void;
}

/**
 * Loads whatever `key` names and returns only that. While not enabled it asks
 * for nothing new, but keeps what it has and lets a request already on its way
 * finish, so coming back to a tab finds its result. After a failure it waits
 * for `run` instead of retrying by itself.
 */
export function useLatestRequest<T>(
  key: string | null,
  enabled: boolean,
  fetcher: (signal: AbortSignal) => Promise<T>,
  onSettled: (outcome: Outcome<T>) => void,
): LatestRequestResult<T> {
  const [request] = useState(() => new LatestRequest<T>());
  const state = useSyncExternalStore(request.subscribe, request.get, request.get);

  const latest = useRef({ fetcher, onSettled });
  useEffect(() => {
    latest.current = { fetcher, onSettled };
  });

  const run = useCallback(() => {
    if (key === null) return;
    const { fetcher, onSettled } = latest.current;
    void request.load(key, fetcher, onSettled);
  }, [key, request]);

  useEffect(() => {
    if (enabled && request.get().key !== key) run();
  }, [enabled, key, request, run]);

  useEffect(() => request.cancel, [request]);

  const current = key !== null && state.key === key;
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    loading: current ? state.loading : enabled && key !== null,
    run,
  };
}
