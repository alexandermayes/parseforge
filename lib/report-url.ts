/**
 * Report state that lives in the URL: which tab, pull and raider a link opens.
 * Pure module, so the rules can be tested without a browser.
 */

export const REPORT_TABS = ["raid", "player", "cla"] as const;
export type ReportTab = (typeof REPORT_TABS)[number];

export interface ReportSelection {
  tab: ReportTab;
  fight: number | null;
  source: number | null;
}

export type ParamChanges = Record<string, string | number | null>;

/**
 * Applies every change to a query string in one go. Two separate writes lose
 * the first one: `router.replace` lands later, so the second write still reads
 * the old address bar.
 */
export function withParams(search: string, changes: ParamChanges): string {
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) params.delete(key);
    else params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

function readId(raw: string | null): number | null {
  return raw !== null && /^\d+$/.test(raw) ? Number(raw) : null;
}

/**
 * A valid `tab` wins. Without one, a `source` means the visitor followed a
 * player link, so it opens on that player; anything else opens on the raid.
 */
export function readSelection(params: { get(key: string): string | null }): ReportSelection {
  const source = readId(params.get("source"));
  const tab = REPORT_TABS.find((t) => t === params.get("tab"));
  return {
    tab: tab ?? (source !== null ? "player" : "raid"),
    fight: readId(params.get("fight")),
    source,
  };
}

/** The pull to show when a link names none: the first kill, else the first pull. */
export function defaultFightId(fights: readonly { id: number; kill: boolean }[]): number | null {
  return (fights.find((f) => f.kill) ?? fights[0])?.id ?? null;
}

/** The pull `fight=last` means. Warcraft Logs numbers pulls in the order they happened. */
export function lastFightId(fights: readonly { id: number }[]): number | null {
  return fights.length > 0 ? Math.max(...fights.map((f) => f.id)) : null;
}
