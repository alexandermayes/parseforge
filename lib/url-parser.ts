// Deliberate duplicate: the Discord bot keeps its own copy of this parser at
// `bot/src/util/parse-url.ts` (separate package, can't import from here). Port
// any change to both; lib/bot-boundary.test.ts checks that they agree.
import { ParsedWCLUrl } from "./wcl-types";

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
    const rest = trimmed.slice(
      trimmed.indexOf(loose[0]) + loose[0].length
    );
    return { code: loose[1], ...extractFightSource(rest) };
  }

  return null;
}

/** Why a pasted link isn't a report. Safe to send to analytics: it holds none of the text. */
export type InvalidLinkReason = "no_host" | "wrong_site" | "character_page" | "no_code";

/** Only for text `parseWCLUrl` turned down. */
export function invalidLinkReason(input: string): InvalidLinkReason {
  const wcl = input.match(/(?:^|[^\w-])warcraftlogs\.com(?![\w-]|\.\w)(\/\S*)?/i);
  if (wcl) return /^\/character(?:\/|$)/i.test(wcl[1] ?? "") ? "character_page" : "no_code";
  return /:\/\/\w|\w\.[a-z]{2,}/i.test(input) ? "wrong_site" : "no_host";
}
