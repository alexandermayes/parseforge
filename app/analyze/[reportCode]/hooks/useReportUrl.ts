import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { readSelection, withParams, type ParamChanges, type ReportSelection } from "@/lib/report-url";

/**
 * Writes the address bar. The history API rather than the router: Next keeps
 * useSearchParams in step with it, it takes effect at once, and it doesn't ask
 * the server to render a page that hasn't changed.
 */
function write(method: "pushState" | "replaceState", changes: ParamChanges) {
  const { pathname, search } = window.location;
  const next = withParams(search, changes);
  if (next !== search) window.history[method](null, "", `${pathname}${next}`);
}

/** A choice the visitor made, so Back undoes it. */
export const pushParams = (changes: ParamChanges) => write("pushState", changes);

/**
 * A correction or a default, which Back should skip. Waits until this render
 * is done: Next starts watching the history API in an effect of its own, and a
 * write before that would leave useSearchParams behind.
 */
export const replaceParams = (changes: ParamChanges) => {
  setTimeout(() => write("replaceState", changes));
};

/**
 * The tab, pull and raider on screen. The address bar is the only copy, so a
 * reload, the Back button and a shared link all show the same thing.
 */
export function useReportSelection(): ReportSelection {
  const params = useSearchParams();
  return useMemo(() => readSelection(params), [params]);
}
