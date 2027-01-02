// D-12: values are CSS custom-property references, not raw hex — the browser
// resolves the active theme's tuned variant (app/globals.css :root/.dark)
// at paint time. Consumers read via classColor() below, which also owns the
// unknown-class fallback.
export const CLASS_COLORS: Record<string, string> = {
  Warrior: "var(--class-warrior)",
  Paladin: "var(--class-paladin)",
  Hunter: "var(--class-hunter)",
  Rogue: "var(--class-rogue)",
  Priest: "var(--class-priest)",
  Shaman: "var(--class-shaman)",
  Mage: "var(--class-mage)",
  Warlock: "var(--class-warlock)",
  Druid: "var(--class-druid)",
  DeathKnight: "var(--class-deathknight)",
  Monk: "var(--class-monk)",
};

/**
 * Raw hex mirror of `CLASS_COLORS`, for `next/og` image generation only.
 * Satori (`next/og`'s `ImageResponse`) is a static image renderer with no
 * CSS engine — it cannot resolve a CSS custom property — so `app/og/cards.tsx`
 * reads colors from here instead. Nothing rendered into the DOM may import
 * this map; use `classColor()` there. The values are the dark theme's, with its
 * lighter Shaman and Death Knight: the game's own are too dark to read as a name.
 */
export const CLASS_COLORS_HEX: Record<string, string> = {
  Warrior: "#C79C6E",
  Paladin: "#F58CBA",
  Hunter: "#ABD473",
  Rogue: "#FFF569",
  Priest: "#FFFFFF",
  Shaman: "#2F8DF0",
  Mage: "#69CCF0",
  Warlock: "#9482C9",
  Druid: "#FF7D0A",
  DeathKnight: "#EA5F77",
  Monk: "#00FF96",
};

/**
 * Resolve a WCL class name to its themed CSS custom-property reference.
 * An unrecognized class name (e.g. a class WCL adds later) resolves to the
 * `--class-default` token rather than a bare literal, so it stays legible
 * in both themes instead of silently defaulting to a color that's wrong on
 * one of them.
 */
export function classColor(className: string): string {
  return CLASS_COLORS[className] ?? "var(--class-default)";
}

// WCL CombatantInfo gear array follows WoW's INVSLOT enum (1-indexed), offset by -1.
// Index 3 is Shirt (INVSLOT_BODY=4), usually empty.
export const GEAR_SLOTS: Record<number, string> = {
  0: "Head",
  1: "Neck",
  2: "Shoulder",
  3: "Shirt",
  4: "Chest",
  5: "Waist",
  6: "Legs",
  7: "Feet",
  8: "Wrist",
  9: "Hands",
  10: "Finger 1",
  11: "Finger 2",
  12: "Trinket 1",
  13: "Trinket 2",
  14: "Back",
  15: "Main Hand",
  16: "Off Hand",
  17: "Ranged / Relic",
  18: "Tabard",
};

export const WCL_API_URL = "https://www.warcraftlogs.com/api/v2/client";
export const WCL_TOKEN_URL = "https://www.warcraftlogs.com/oauth/token";

export const ANALYSIS_CACHE_TTL = 10 * 60 * 1000; // 10 minutes
export const TOKEN_EXPIRY_BUFFER = 60; // seconds before expiry to refresh

export const TOP_PLAYERS_TO_FETCH = 3;

// ─── Rate limiting (per-IP, sliding window) ──────────────────────────
// Requests allowed per IP per RATE_LIMIT_WINDOW, tuned per route by cost —
// `/api/cla` fans out the most so it's the tightest. `timeline` is tighter
// still than `analyze`: a single request can page the cast-events field up
// to twenty times (see TIMELINE_CASTS_PAGE_QUERY in lib/wcl-queries.ts).
// Enforced only when Redis is configured; a no-op in local dev (see
// lib/rate-limit.ts). Keys are the bucket strings passed to
// checkRateLimit(); the two report routes get their own buckets so a cheap
// GET never starves the other.
export const RATE_LIMIT_WINDOW = "60 s"; // Upstash duration string
export const RATE_LIMITS: Record<string, number> = {
  analyze: 30,
  "raid-overview": 30,
  cla: 10,
  "raid-prep": 10,
  report: 60,
  "report-players": 60,
  timeline: 20,
  // A guild page, or the guild behind a pasted link. An uncached one costs two
  // lookups, so it gets less than a report does.
  guild: 20,
  // Who is signed in. "Check again" asks Discord each time.
  me: 20,
  "sign-in": 10,
  // D-16: the ParseForge Discord bot's own authenticated lane (lib/rate-limit.ts
  // checkCallerRateLimit) on /api/analyze, /api/raid-overview and /api/report.
  // Per Discord member, via the bot's authenticated x-parseforge-bot-key header —
  // replaces the per-IP bucket only for authenticated bot traffic.
  "bot-member": 12,
  // One ceiling across ALL bot traffic on those three routes combined, regardless
  // of which member is calling — bounds total spend even if member ids are spoofed.
  "bot-aggregate": 120,
};
// The most Warcraft Logs queries one caller may have answered in an hour
// (lib/caller.ts). The hour's 9,000 points are about 3,400 queries, and a pull
// nobody has opened yet takes four, so this is 75 new pulls and about a
// eleventh of the hour. A raid night with every wipe is 30 to 40 pulls.
export const CALLER_QUERIES_PER_HOUR = 300;

/** How many times the limits above a supporter gets. */
export const SUPPORTER_RATE_MULTIPLIER = 3;

// Cap on fights per /api/cla request. Each selected fight fans out to multiple
// WCL queries (buff batches + combatant info), so this bounds the worst-case
// WCL spend a single request can trigger.
export const MAX_CLA_FIGHTS = 15;

// Cap on pulls per /api/raid-prep request. They all come back in one query, or
// a few for a very long log, so this bounds the size of the answer.
export const MAX_PREP_PULLS = 100;

// ─── Raid Overview (RPB) Constants ───────────────────────────────────

import type { RaidRole } from "./wcl-types";

// Spec → raid role, for the specs Warcraft Logs names across every supported
// game. "Justicar" is its name for a tanking Protection paladin and "Warden"
// for a bear.
const ROLE_MAP: Record<string, Record<string, RaidRole>> = {
  Warrior: { Protection: "Tank", __default: "Physical" },
  Paladin: { Holy: "Healer", Protection: "Tank", Justicar: "Tank", __default: "Physical" },
  Hunter: { __default: "Physical" },
  Rogue: { __default: "Physical" },
  Priest: { Discipline: "Healer", Holy: "Healer", __default: "Caster" },
  Shaman: { Enhancement: "Physical", Restoration: "Healer", __default: "Caster" },
  Mage: { __default: "Caster" },
  Warlock: { __default: "Caster" },
  Druid: { Balance: "Caster", Restoration: "Healer", Guardian: "Tank", Warden: "Tank", __default: "Physical" },
  DeathKnight: { Blood: "Tank", __default: "Physical" },
  Monk: { Brewmaster: "Tank", Mistweaver: "Healer", __default: "Physical" },
};

/** The group Warcraft Logs filed a player under for the fight. */
export type PlayerGroup = "tanks" | "healers" | "dps";

/**
 * Raid role for one player. Warcraft Logs' own grouping wins over the spec
 * name, because it is based on what the player did: a Feral druid can be either
 * a bear or a cat, and only the group says which.
 */
export function classifyRole(className: string, spec: string, group?: PlayerGroup): RaidRole {
  if (group === "tanks") return "Tank";
  if (group === "healers") return "Healer";
  const classMap = ROLE_MAP[className];
  const role = classMap?.[spec] ?? classMap?.__default ?? "Physical";
  if (group !== "dps") return role;
  // Filed under damage despite a tank or healer spec.
  if (role === "Healer") return "Caster";
  return role === "Tank" ? "Physical" : role;
}

export const ROLE_SORT_ORDER: Record<RaidRole, number> = {
  Tank: 0,
  Healer: 1,
  Caster: 2,
  Physical: 3,
};

// D-12: values are CSS custom-property references — see CLASS_COLORS' comment
// above for why. `roleColorAlpha()` below is the translucent-tint helper.
export const ROLE_COLORS: Record<RaidRole, string> = {
  Tank: "var(--role-tank)",
  Healer: "var(--role-healer)",
  Caster: "var(--role-caster)",
  Physical: "var(--role-physical)",
};

/**
 * Raw hex mirror of `ROLE_COLORS`, for `next/og` image generation only —
 * see `CLASS_COLORS_HEX`'s JSDoc for why. Nothing rendered into the DOM may
 * import this map.
 */
export const ROLE_COLORS_HEX: Record<RaidRole, string> = {
  Tank: "#60A5FA",   // blue-400
  Healer: "#4ADE80", // green-400
  Caster: "#C084FC",  // purple-400
  Physical: "#FBBF24", // amber-400
};

/** The logo's gold, light to dark, for the share images. */
export const LOGO_GOLD_HEX = ["#D4A843", "#F59E0B"] as const;

/**
 * Resolve a raid role to its themed CSS custom-property reference. Mirrors
 * `classColor()` — components read the role's solid color through this
 * accessor rather than indexing `ROLE_COLORS` directly, keeping the map an
 * internal implementation detail.
 */
export function roleColor(role: RaidRole): string {
  return ROLE_COLORS[role];
}

/**
 * Translucent tint for role badges: a `color-mix` expression over the role's
 * token. Replaces the previous alpha-suffix string concatenation
 * (`ROLE_COLORS[role] + "20"`), which silently produces an invalid CSS color
 * the moment the value is a custom-property reference instead of a hex
 * literal.
 */
export function roleColorAlpha(role: RaidRole, percent: number): string {
  return `color-mix(in oklch, ${ROLE_COLORS[role]} ${percent}%, transparent)`;
}

// ─── Performance Grade ──────────────────────────────────────────────

export type PerformanceGrade = "S" | "A" | "B" | "C" | "D";

export function getPerformanceGrade(percentile: number): PerformanceGrade {
  if (percentile >= 95) return "S";
  if (percentile >= 75) return "A";
  if (percentile >= 50) return "B";
  if (percentile >= 25) return "C";
  return "D";
}

// Performance tiers (DSGN-01) map directly onto the WoW item-quality scale
// these grades/percentiles already evoke — S/99th = artifact (gold), down to
// D/lowest = common. Values name --tier-* tokens (app/globals.css), never a
// Tailwind palette family + shade, so a caller can't reintroduce a raw
// palette color by copying an existing return value. See lib/constants.test.ts
// for the invariant that enforces this.
export const GRADE_COLORS: Record<PerformanceGrade, string> = {
  S: "text-tier-artifact bg-tier-artifact/20 border-tier-artifact/30",
  A: "text-tier-epic bg-tier-epic/20 border-tier-epic/30",
  B: "text-tier-rare bg-tier-rare/20 border-tier-rare/30",
  C: "text-tier-uncommon bg-tier-uncommon/20 border-tier-uncommon/30",
  D: "text-tier-common bg-tier-common/20 border-tier-common/30",
};

// Shared percentile-based color utility
export function percentileColor(p: number): string {
  if (p >= 99) return "text-tier-artifact";
  if (p >= 95) return "text-tier-legendary";
  if (p >= 75) return "text-tier-epic";
  if (p >= 50) return "text-tier-rare";
  if (p >= 25) return "text-tier-uncommon";
  return "text-tier-common";
}

export function percentileBg(p: number): string {
  if (p >= 99) return "bg-tier-artifact/20 text-tier-artifact border-tier-artifact/30";
  if (p >= 95) return "bg-tier-legendary/20 text-tier-legendary border-tier-legendary/30";
  if (p >= 75) return "bg-tier-epic/20 text-tier-epic border-tier-epic/30";
  if (p >= 50) return "bg-tier-rare/20 text-tier-rare border-tier-rare/30";
  if (p >= 25) return "bg-tier-uncommon/20 text-tier-uncommon border-tier-uncommon/30";
  return "bg-tier-common/20 text-tier-common border-tier-common/30";
}

// Healer overheal / healing-uptime color bands (D-08). Consumed by both the
// raid overview's Healer Breakdown panel (app/components/RaidOverview.tsx)
// and the player page's healer comparison rows (app/components/DpsComparison.tsx)
// so a healer's overheal/uptime badge is the same color on both surfaces for
// the same fight — a single set of threshold bands, not two copies that could
// drift apart. Reproduces the threshold bands the two components previously
// defined privately (D-08 consolidation), byte-for-byte.
export function overhealColor(pct: number): string {
  if (pct <= 20) return "text-status-good";
  if (pct <= 40) return "text-status-warn";
  return "text-status-bad";
}

export function activityColor(pct: number): string {
  if (pct >= 95) return "text-foreground";
  if (pct >= 80) return "text-status-warn";
  return "text-status-bad";
}

// TBC/Classic talent tree names per class (order matches CombatantInfo talents array)
export const CLASS_TALENT_TREES: Record<string, string[]> = {
  Warrior: ["Arms", "Fury", "Protection"],
  Paladin: ["Holy", "Protection", "Retribution"],
  Hunter: ["Beast Mastery", "Marksmanship", "Survival"],
  Rogue: ["Assassination", "Combat", "Subtlety"],
  Priest: ["Discipline", "Holy", "Shadow"],
  Shaman: ["Elemental", "Enhancement", "Restoration"],
  Mage: ["Arcane", "Fire", "Frost"],
  Warlock: ["Affliction", "Demonology", "Destruction"],
  Druid: ["Balance", "Feral Combat", "Restoration"],
  DeathKnight: ["Blood", "Frost", "Unholy"],
  Monk: ["Brewmaster", "Mistweaver", "Windwalker"],
};
