// ─── Guild links ─────────────────────────────────────────────────────────
// Names, realms and links for guild pages. Safe in the browser: the guild form
// reads what was typed with these before anything is asked of Warcraft Logs.
// The lookups themselves are in lib/guild.ts, on the server.

import { GAME_VERSIONS } from "./game-versions";

export const GUILD_REGIONS = ["us", "eu", "kr", "tw", "cn"] as const;
export type GuildRegion = (typeof GUILD_REGIONS)[number];

export function isGuildRegion(value: unknown): value is GuildRegion {
  return typeof value === "string" && (GUILD_REGIONS as readonly string[]).includes(value);
}

/**
 * The Warcraft Logs site a guild's realm belongs to. A report opens on the
 * default API host whatever game it is from, but a guild or character looked up
 * by realm is found only on its own site: a Classic character asked for on
 * www.warcraftlogs.com comes back null (see scripts/record-wcl-fixtures.mjs).
 * Every Classic game, Anniversary realms included, is on the classic site.
 */
export type LogsSite = "classic" | "forever";

export const LOGS_SITES: readonly LogsSite[] = ["classic", "forever"];

export function isLogsSite(value: unknown): value is LogsSite {
  return typeof value === "string" && (LOGS_SITES as readonly string[]).includes(value);
}

export function siteHost(site: LogsSite): string {
  return GAME_VERSIONS[site].logsHost;
}

export interface GuildRef {
  region: GuildRegion;
  /** The realm as Warcraft Logs writes it in a link: "old-blanchy". */
  server: string;
  name: string;
}

const SERVER_SLUG_RE = /^[\p{L}\p{N}-]{2,48}$/u;
const GUILD_NAME_RE = /^[\p{L}\p{M}\p{N} '’.\-_]{1,48}$/u;
const REPORT_CODE_RE = /^(?:a:)?[a-zA-Z0-9]{10,20}$/;

/** "Old Blanchy" -> "old-blanchy", "Kel'Thuzad" -> "kelthuzad". */
export function realmSlug(realm: string): string {
  return realm
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

// WoW Forever names realms for their rules, and those aren't written like words.
const RULESETS = new Map([["pvp", "PvP"], ["pve", "PvE"], ["rp", "RP"]]);

/** A realm's name from its slug, until Warcraft Logs says how it's written: "old-blanchy" -> "Old Blanchy". */
export function realmLabel(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => RULESETS.get(word) ?? word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** Null unless every part could belong to a real guild. Tidies the name's spaces. */
export function makeGuildRef(region: unknown, server: unknown, name: unknown): GuildRef | null {
  if (typeof region !== "string" || typeof server !== "string" || typeof name !== "string") return null;
  const r = region.toLowerCase();
  const s = realmSlug(server);
  const n = name.trim().replace(/\s+/g, " ");
  if (!isGuildRegion(r) || !SERVER_SLUG_RE.test(s) || !GUILD_NAME_RE.test(n)) return null;
  return { region: r, server: s, name: n };
}

function decode(part: string | undefined): string | null {
  if (part === undefined) return null;
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}

/** A guild page's params, which Next hands over still encoded. */
export function readGuildParams(params: { region: string; server: string; name: string }): GuildRef | null {
  return makeGuildRef(decode(params.region), decode(params.server), decode(params.name));
}

export function guildPath(ref: GuildRef, site?: LogsSite | null): string {
  const path = `/guild/${ref.region}/${encodeURIComponent(ref.server)}/${encodeURIComponent(ref.name)}`;
  return site === "forever" ? `${path}?site=forever` : path;
}

/** What someone typed or pasted into the guild field. */
export type GuildInput =
  | { kind: "guild"; ref: GuildRef; site: LogsSite | null }
  | { kind: "guild-id"; id: number; site: LogsSite | null }
  | { kind: "report"; code: string }
  /** A Warcraft Logs link that is neither a guild nor a report, such as a character. */
  | { kind: "other-link" }
  | { kind: "name"; name: string };

/**
 * Reads the field. Only text with "warcraftlogs.com" or "/reports/" in it is a
 * link: a guild called "Sagebrushwind" would otherwise pass for a report code,
 * which is any 10 to 20 letters and digits.
 */
export function parseGuildInput(text: string): GuildInput {
  const trimmed = text.trim();
  const link = trimmed.match(/(?:^|[^\w.-])(?:(\w+)\.)?warcraftlogs\.com(\/\S*)?/i);
  const path = link ? (link[2] ?? "") : trimmed.includes("/reports/") ? trimmed : null;
  if (path === null) return { kind: "name", name: trimmed };

  const sub = link?.[1]?.toLowerCase();
  const site: LogsSite | null = sub === "forever" ? "forever" : sub && sub !== "www" ? "classic" : null;

  const byName = path.match(/\/guild\/([a-z]{2})\/([^/?#\s]+)\/([^/?#\s]+)/i);
  if (byName) {
    const ref = makeGuildRef(decode(byName[1]), decode(byName[2]), decode(byName[3]));
    if (ref) return { kind: "guild", ref, site };
  }

  const byId = path.match(/\/guild\/[a-z-]+\/(\d{1,10})(?:[/?#]|$)/i);
  if (byId) return { kind: "guild-id", id: Number(byId[1]), site };

  const report = path.match(/\/reports\/((?:a:)?[a-zA-Z0-9]{10,20})/);
  if (report && REPORT_CODE_RE.test(report[1])) return { kind: "report", code: report[1] };

  return { kind: "other-link" };
}
