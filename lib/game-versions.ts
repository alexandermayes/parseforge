// ─── Game versions ───────────────────────────────────────────────────────
// The one place that knows how the supported games differ. Every engine, page
// and outbound link reads from GAME_VERSIONS instead of comparing version
// strings itself, so supporting another game means adding an entry here (plus
// its data in lib/generated), not finding every `!== "mists"` in the app.

export type GameVersionId = "forever" | "classic" | "tbc" | "wrath" | "cata" | "mists";

export interface GameVersion {
  id: GameVersionId;
  /** Player-facing name. */
  label: string;
  /** Path segment and tooltip domain wowhead.com uses for this game. */
  wowheadDomain: string;
  /** Warcraft Logs site that hosts this game's reports. */
  logsHost: string;
  /** Talent points a max-level character has spent. */
  talentPoints: number;
  /**
   * How a talent build is recorded: points per tree ("trees"), one ranked
   * entry per talent in a three-tree class ("ranked"), or one pick per row
   * ("picks").
   */
  talentFormat: "trees" | "ranked" | "picks";
  hasGems: boolean;
  /** Oils, sharpening stones, poisons and shaman weapon buffs exist. */
  hasWeaponEnhancements: boolean;
  /**
   * Elixirs are split into battle and guardian, one of each, and together they
   * replace a flask. Where this is false any elixir is simply an elixir.
   */
  splitsElixirs: boolean;
  /**
   * Whether logs reliably record raid buffs cast before the pull. Where they do
   * not, an absent buff is reported as "not recorded", never as "missing".
   */
  recordsPrePullBuffs: boolean;
  /** Classes that can cast Bloodlust / Heroism / Time Warp. */
  raidHasteClasses: readonly string[];
  /** Gear slots (0-based, Warcraft Logs order) expected to carry an enchant. */
  enchantableSlots: ReadonlySet<number>;
}

// Head (0) and Shoulder (2) are left out everywhere: their enchants come from
// reputation or rare turn-ins and Warcraft Logs reports them inconsistently,
// so flagging them would mostly accuse raiders of things they cannot fix.
// Off Hand (16) is left out because held-in-off-hand items cannot be enchanted.
const STANDARD_ENCHANT_SLOTS = [
  4, // Chest
  6, // Legs
  7, // Feet
  8, // Wrist
  9, // Hands
  14, // Back
  15, // Main Hand
] as const;

export const GAME_VERSIONS: Record<GameVersionId, GameVersion> = {
  forever: {
    id: "forever",
    label: "WoW Forever",
    wowheadDomain: "forever",
    logsHost: "forever.warcraftlogs.com",
    talentPoints: 51,
    talentFormat: "ranked",
    hasGems: false,
    hasWeaponEnhancements: true,
    splitsElixirs: false,
    // Across 218 raiders in 16 public launch-week raid reports, Fortitude,
    // Kings, Intellect and the other long buffs were recorded for a handful of
    // a full raid (mages without their own Arcane Intellect on a kill), while
    // flasks, elixirs, food and Battle Shout were recorded normally.
    recordsPrePullBuffs: false,
    raidHasteClasses: [],
    // Neck enchants are new in Forever; 162 of those 218 raiders had one.
    enchantableSlots: new Set([1, ...STANDARD_ENCHANT_SLOTS]),
  },
  classic: {
    id: "classic",
    label: "WoW Classic",
    wowheadDomain: "classic",
    logsHost: "classic.warcraftlogs.com",
    talentPoints: 51,
    talentFormat: "trees",
    hasGems: false,
    hasWeaponEnhancements: true,
    splitsElixirs: false,
    recordsPrePullBuffs: true,
    raidHasteClasses: [],
    enchantableSlots: new Set(STANDARD_ENCHANT_SLOTS),
  },
  tbc: {
    id: "tbc",
    label: "TBC Classic",
    wowheadDomain: "tbc",
    logsHost: "classic.warcraftlogs.com",
    talentPoints: 61,
    talentFormat: "trees",
    hasGems: true,
    hasWeaponEnhancements: true,
    splitsElixirs: true,
    recordsPrePullBuffs: true,
    raidHasteClasses: ["Shaman"],
    enchantableSlots: new Set(STANDARD_ENCHANT_SLOTS),
  },
  wrath: {
    id: "wrath",
    label: "Wrath Classic",
    wowheadDomain: "wotlk",
    logsHost: "classic.warcraftlogs.com",
    talentPoints: 71,
    talentFormat: "trees",
    hasGems: true,
    hasWeaponEnhancements: true,
    splitsElixirs: true,
    recordsPrePullBuffs: true,
    raidHasteClasses: ["Shaman"],
    enchantableSlots: new Set(STANDARD_ENCHANT_SLOTS),
  },
  cata: {
    id: "cata",
    label: "Cataclysm Classic",
    wowheadDomain: "cata",
    logsHost: "classic.warcraftlogs.com",
    talentPoints: 41,
    talentFormat: "trees",
    hasGems: true,
    hasWeaponEnhancements: true,
    splitsElixirs: true,
    recordsPrePullBuffs: true,
    raidHasteClasses: ["Shaman", "Mage"],
    enchantableSlots: new Set(STANDARD_ENCHANT_SLOTS),
  },
  mists: {
    id: "mists",
    label: "Mists of Pandaria Classic",
    wowheadDomain: "mop-classic",
    logsHost: "classic.warcraftlogs.com",
    talentPoints: 6,
    talentFormat: "picks",
    hasGems: true,
    hasWeaponEnhancements: false,
    splitsElixirs: true,
    recordsPrePullBuffs: true,
    raidHasteClasses: ["Shaman", "Mage"],
    enchantableSlots: new Set(STANDARD_ENCHANT_SLOTS),
  },
};

/** Every game the site covers, the way raiders name them. */
export const SUPPORTED_GAMES_TEXT =
  "WoW Forever, Classic Era, Season of Discovery, The Burning Crusade, Wrath of the Lich King, Cataclysm, Mists of Pandaria, and Anniversary realms";

export function isGameVersionId(value: unknown): value is GameVersionId {
  return typeof value === "string" && Object.hasOwn(GAME_VERSIONS, value);
}

/** Registry entry for an id that may have crossed an API boundary as a string. */
/** What counts as covered: in some games one elixir on its own isn't enough. */
export function flaskWords(id: GameVersionId): string {
  return getGameVersion(id).splitsElixirs ? "flask or elixir pair" : "flask or elixir";
}

export function getGameVersion(id: string): GameVersion {
  return isGameVersionId(id) ? GAME_VERSIONS[id] : GAME_VERSIONS.classic;
}

// ─── Detection ───────────────────────────────────────────────────────────

// Warcraft Logs expansion ids. Authoritative, and immune to abbreviated zone
// names: the report-level zone.name is a combined label like "SSC / TK" that
// matches no full zone name.
const EXPANSION_ID_TO_VERSION: Record<number, GameVersionId> = {
  1000: "classic",
  1001: "tbc",
  1002: "wrath",
  1003: "cata",
  1004: "mists",
  3001: "forever",
};

// Warcraft Logs `masterData.gameVersion`. Only Forever's value is mapped: it is
// the sole signal on a Forever report with no raid in it, because dungeon logs
// carry no zone at all. The other games always have a zone.
const GAME_VERSION_TO_VERSION: Record<number, GameVersionId> = {
  7: "forever",
};

// Last resort for reports with neither id. Checked newest first. Forever's
// raids are deliberately absent: "Hyjal" and "Onyxia" also name TBC and Classic
// raids, and a Forever report always carries one of the ids above.
const ZONE_NAMES: Array<[GameVersionId, string[]]> = [
  ["mists", [
    "Mogu'shan Vaults", "Heart of Fear", "Terrace of Endless Spring",
    "Throne of Thunder", "Siege of Orgrimmar",
  ]],
  ["cata", [
    "Blackwing Descent", "Bastion of Twilight", "Throne of the Four Winds",
    "Firelands", "Dragon Soul", "Baradin Hold",
  ]],
  ["wrath", [
    "Obsidian Sanctum", "Eye of Eternity", "Ulduar",
    "Trial of the Crusader", "Trial of the Grand Crusader",
    "Icecrown Citadel", "Ruby Sanctum", "Vault of Archavon",
  ]],
  ["tbc", [
    "Karazhan", "Gruul", "Magtheridon", "Serpentshrine", "Tempest Keep",
    "Hyjal", "Black Temple", "Sunwell", "Zul'Aman",
  ]],
];

export interface ReportVersionSignals {
  expansionId?: number | null;
  gameVersion?: number | null;
  zoneName?: string | null;
}

/** Work out which game a report comes from. Unrecognized reports read as Classic. */
export function detectGameVersion(signals: ReportVersionSignals): GameVersionId {
  const { expansionId, gameVersion, zoneName } = signals;
  if (expansionId != null && EXPANSION_ID_TO_VERSION[expansionId]) {
    return EXPANSION_ID_TO_VERSION[expansionId];
  }
  if (gameVersion != null && GAME_VERSION_TO_VERSION[gameVersion]) {
    return GAME_VERSION_TO_VERSION[gameVersion];
  }
  const zone = zoneName?.toLowerCase();
  if (zone) {
    for (const [version, names] of ZONE_NAMES) {
      if (names.some((name) => zone.includes(name.toLowerCase()))) return version;
    }
  }
  return "classic";
}

/** The same, straight from a Warcraft Logs report payload. */
export function reportGameVersion(report: {
  zone?: { name?: string; expansion?: { id: number } } | null;
  masterData?: { gameVersion?: number };
}): GameVersionId {
  return detectGameVersion({
    expansionId: report.zone?.expansion?.id,
    gameVersion: report.masterData?.gameVersion,
    zoneName: report.zone?.name,
  });
}

// ─── Outbound links ──────────────────────────────────────────────────────

/** Wowhead's own name for a game ("wotlk", "mop-classic"), for URLs and tooltips. */
export function toWowheadDomain(version: string): string {
  return getGameVersion(version).wowheadDomain;
}

/** Link to a report on the Warcraft Logs site that hosts that game. */
export function buildLogsUrl(
  version: string,
  code: string,
  fightId?: number,
  sourceId?: number,
): string {
  const parts: string[] = [];
  if (fightId !== undefined) parts.push(`fight=${fightId}`);
  if (sourceId !== undefined) parts.push(`source=${sourceId}`);
  const hash = parts.length > 0 ? `#${parts.join("&")}` : "";
  return `https://${getGameVersion(version).logsHost}/reports/${code}${hash}`;
}

// ─── WoW Forever raids ───────────────────────────────────────────────────

export interface RaidInfo {
  name: string;
  size: number;
  bosses: ReadonlyArray<{ encounterId: number; name: string }>;
}

// Encounter ids from the 1.60.1 client's DungeonEncounter table; names as
// Warcraft Logs shows them where the two differ (it names the boss, the client
// names the fight, for 3340-3342), so this reads the same as a raider's log.
// Presentation only: no engine depends on it, and a boss added in a patch is
// analyzed without being listed here.
export const FOREVER_RAIDS: readonly RaidInfo[] = [
  {
    name: "Onyxia's Lair",
    size: 40,
    bosses: [{ encounterId: 251084, name: "Onyxia" }],
  },
  {
    name: "Hyjal Summit",
    size: 20,
    bosses: [
      { encounterId: 3337, name: "Bandalar, Summit Guardian" },
      { encounterId: 3338, name: "Old Gloomlurker" },
      { encounterId: 3339, name: "Time-Lost Battalion" },
      { encounterId: 3340, name: "Sylvestris Dusksong" },
      { encounterId: 3341, name: "Anara Chillwind" },
      { encounterId: 3342, name: "Elder Minderel" },
      { encounterId: 3343, name: "Tracker Stillwind" },
      { encounterId: 3344, name: "Ancient of Decay" },
      { encounterId: 3345, name: "Gharalis the Abyssal" },
      { encounterId: 3346, name: "Kathris the Haunted" },
      { encounterId: 3347, name: "Council of Thorns" },
      { encounterId: 3348, name: "Nythus the Dreambound" },
      { encounterId: 3349, name: "The Wild King" },
    ],
  },
  {
    name: "The Barrow Deeps",
    size: 10,
    bosses: [
      { encounterId: 3491, name: "Chillhowl" },
      { encounterId: 3483, name: "Well of Sorrow" },
      { encounterId: 3484, name: "Amethrax" },
      { encounterId: 3489, name: "Khalith the Dreadspinner" },
      { encounterId: 3486, name: "Elder Tangleclaw" },
      { encounterId: 3485, name: "Torment of the Sayaad" },
      { encounterId: 3487, name: "Del'lynar Songwood" },
      { encounterId: 3490, name: "Sonya Darkhallow" },
      { encounterId: 3488, name: "Umbrinoth" },
    ],
  },
];
