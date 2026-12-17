"use client";

import { useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { withParams } from "./report-url";

/**
 * Tab state kept in a URL search param, so a section can be linked to. The
 * default stays out of the URL to keep it short, and the allow-list ignores
 * stale or hand-edited values. Replaces the history entry rather than adding
 * one, so Back leaves the raider instead of stepping through sections.
 */
export function useUrlTabState<T extends string>(
  key: string,
  defaultValue: T,
  allowed: readonly T[],
): [T, (value: T) => void] {
  const raw = useSearchParams().get(key);
  const value = allowed.find((v) => v === raw) ?? defaultValue;

  const setValue = useCallback(
    (next: T) => {
      const { pathname, search } = window.location;
      const query = withParams(search, { [key]: next === defaultValue ? null : next });
      window.history.replaceState(null, "", `${pathname}${query}`);
    },
    [key, defaultValue],
  );

  return [value, setValue];
}
