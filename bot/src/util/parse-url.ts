// Deliberate duplicate of the web app's `lib/url-parser.ts`. The bot is a
// separate package and can't import from the Next app, so the two copies are
// kept byte-for-byte identical in behavior — port any change to both.

export interface ParsedWCLUrl {
  code: string;
  fightId?: number;
  /** The link said `fight=last`, which names no pull by number. */
  lastFight?: true;
  sourceId?: number;
}

/**
 * Pull fight/source out of a raw fragment/query blob. Handles both the
 * hash style (`#fight=5&source=12`) and the query style (`?fight=5&source=12`)
 * that Warcraft Logs uses interchangeably.
 */
function extractFightSource(...parts: string[]): Omit<ParsedWCLUrl, "code"> {
  const blob = parts.filter(Boolean).join("&");
  const out: Omit<ParsedWCLUrl, "code"> = {};

  const fight = blob.match(/(?:^|[#&?])fight=([^&\s]+)/);
  if (fight && /^last\b/.test(fight[1])) {
    out.lastFight = true;
  } else if (fight) {
    const n = parseInt(fight[1], 10);
    if (!Number.isNaN(n)) out.fightId = n;
  }

  const source = blob.match(/(?:^|[#&?])source=(\d+)/);
  if (source) {
    const n = parseInt(source[1], 10);
    if (!Number.isNaN(n)) out.sourceId = n;
  }

  return out;
}

/**
 * Parse a Warcraft Logs URL into its components.
 * Supports:
 *   https://forever.warcraftlogs.com/reports/ABC123#fight=5&source=12
 *   https://classic.warcraftlogs.com/reports/ABC123#fight=5&source=12
 *   https://www.warcraftlogs.com/reports/ABC123?fight=5&source=12
 *   https://www.warcraftlogs.com/reports/ABC123
 *   https://www.warcraftlogs.com/reports/a:ABC123 (an anonymous report; the
 *   `a:` is part of its code)
 *   https://www.warcraftlogs.com/reports/ABC123#fight=last
 *   ABC123 (just the report code)
 *   Pasted text with a report URL somewhere inside it (e.g. shared from a
 *   phone or Discord: "check this out https://.../reports/ABC123 gg")
 */
export function parseWCLUrl(input: string): ParsedWCLUrl | null {
  const trimmed = input.trim();

  // Try as a plain report code (alphanumeric, 16 chars typical)
  if (/^(?:a:)?[a-zA-Z0-9]{10,20}$/.test(trimmed)) {
    return { code: trimmed };
  }

  // Try as a well-formed URL first — most reliable for fragment/query params.
  try {
    const urlStr = trimmed.includes("://") ? trimmed : `https://${trimmed}`;
    const url = new URL(urlStr);

    const pathMatch = url.pathname.match(/\/reports\/((?:a:)?[a-zA-Z0-9]{10,20})/);
    if (pathMatch) {
      return {
        code: pathMatch[1],
        ...extractFightSource(url.hash, url.search),
      };
    }
  } catch {
    // Not a parseable URL on its own — fall through to a loose scan.
  }

  // Loose fallback: extract a /reports/<code> from text that may include
  // surrounding words (common when sharing from a mobile app or Discord),
  // where the input isn't a bare URL and `new URL()` above fails.
  const loose = trimmed.match(/\/reports\/((?:a:)?[a-zA-Z0-9]{10,20})/);
  if (loose) {
    const rest = trimmed.slice(trimmed.indexOf(loose[0]) + loose[0].length);
    return { code: loose[1], ...extractFightSource(rest) };
  }

  return null;
}

/**
 * Link to a report on the Warcraft Logs site that hosts that game. Mirrors
 * `buildLogsUrl` in the web app's `lib/game-versions.ts`.
 */
export function buildLogsUrl(
  gameVersion: string | undefined,
  code: string,
  fightId?: number,
  sourceId?: number,
): string {
  const host = gameVersion === "forever" ? "forever" : "classic";
  let url = `https://${host}.warcraftlogs.com/reports/${code}`;
  const parts: string[] = [];
  if (fightId !== undefined) parts.push(`fight=${fightId}`);
  if (sourceId !== undefined) parts.push(`source=${sourceId}`);
  if (parts.length > 0) url += `#${parts.join("&")}`;
  return url;
}
