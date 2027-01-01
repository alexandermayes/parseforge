import type { GameVersionId } from "./game-versions";

// ─── WCL API Response Types ──────────────────────────────────────────

export interface WCLFight {
  id: number;
  name: string;
  encounterID: number;
  kill: boolean;
  startTime: number;
  endTime: number;
  difficulty: number;
  bossPercentage: number;
  fightPercentage: number;
  /** Who took part, by actor id. Only REPORT_META_QUERY asks for it. */
  friendlyPlayers?: (number | null)[] | null;
}

export interface WCLActor {
  id: number;
  name: string;
  type: string;
  subType: string;
  server?: string;
  icon?: string;
}

export interface WCLReportData {
  title: string;
  owner: { name: string };
  startTime: number;
  endTime: number;
  /** Null on reports with no ranked zone, e.g. dungeon-only logs. */
  zone: { id: number; name: string; expansion?: { id: number } } | null;
  /** The guild it was logged for. Null for a personal log. */
  guild?: { name: string; server: { slug: string; region: { compactName: string } } } | null;
  fights: WCLFight[];
  masterData: {
    gameVersion?: number;
    actors: WCLActor[];
  };
}

export interface WCLGearItem {
  id: number;
  slot: number;
  quality: number | string;
  icon: string;
  name?: string;
  itemLevel?: number;
  permanentEnchant?: number;
  permanentEnchantName?: string;
  temporaryEnchant?: number;
  temporaryEnchantName?: string;
  gems?: Array<{ id: number; itemLevel: number; icon?: string; name?: string }>;
  setID?: number;
}

export interface WCLTalent {
  name: string;
  guid: number;
  type: number;
  abilityIcon: string;
  points: number;
}

// Raw CombatantInfo event from WCL events API
export interface WCLCombatantInfoEvent {
  timestamp: number;
  type: string;
  /** The pull it was recorded on. */
  fight?: number;
  sourceID: number;
  gear: Array<{
    id: number;
    quality: number;
    icon: string;
    itemLevel?: number;
    permanentEnchant?: number;
    temporaryEnchant?: number;
    gems?: Array<{ id: number; itemLevel: number; icon?: string }>;
    setID?: number;
  }>;
  /** Buffs active at the pull: bare spell ids or objects, depending on the game. */
  auras?: Array<number | { ability: number; source?: number; stacks?: number; icon?: string; name?: string }>;
  talents: Array<{ id: number; icon: string }>;
  talentTree?: Array<{ id: number; rank?: number; icon?: string }>;
  specID?: number;
}

// Rankings gear item (different format from events API)
export interface WCLRankingGearItem {
  name: string;
  quality: string;
  id: number;
  icon: string;
  /** An enchant id. Not seen in a recorded response, so either type is read. */
  permanentEnchant?: number | string;
}

// Rankings talent item
export interface WCLRankingTalent {
  name: string;
  id: number;
  icon: string;
}

export interface WCLCombatantInfo {
  stats: {
    Speed?: { min: number };
    Stamina?: { min: number };
    Intellect?: { min: number };
    Strength?: { min: number };
    Agility?: { min: number };
    Armor?: { min: number };
    [key: string]: { min: number } | undefined;
  };
  talents: WCLTalent[];
  gear: WCLGearItem[];
  specIDs: number[];
}

export interface WCLDamageEntry {
  name: string;
  guid: number;
  type: number;
  abilityIcon: string;
  total: number;
  totalReduced: number;
  uses?: number;
}

export interface WCLBuffEntry {
  name: string;
  guid: number;
  type: number;
  abilityIcon: string;
  totalUptime: number;
  totalUses: number;
  bands?: Array<{ startTime: number; endTime: number }>;
}

export interface WCLCastEntry {
  name: string;
  guid: number;
  type: number;
  abilityIcon: string;
  total: number;
}

export interface WCLPlayerDetails {
  name: string;
  id: number;
  guid: number;
  type: string;
  icon: string;
  specs: (string | { spec: string; count: number })[];
  /** Which of playerDetails' three groups the player came from; set by flattenPlayerDetails. */
  group?: "tanks" | "healers" | "dps";
  minItemLevel: number;
  maxItemLevel: number;
  combatantInfo: WCLCombatantInfo;
}

export interface WCLRanking {
  name: string;
  class: string;
  spec: string;
  amount: number;
  duration: number;
  startTime: number;
  report: { code: string; fightID: number; startTime: number };
  guild?: { name: string; faction: number };
  server?: { name: string; region: string };
  bracketData?: number;
  best?: boolean;
  talents?: WCLRankingTalent[];
  gear?: WCLRankingGearItem[];
}

export interface WCLRankingsData {
  page: number;
  hasMorePages: boolean;
  count: number;
  rankings: WCLRanking[];
}

// ─── Cast Timeline Types ─────────────────────────────────────────────
// Field names match the recorded response in
// lib/__fixtures__/demo-timeline-casts.json (README.md A1/A2) — not a guess.

/** A single cast event, exactly as WCL's events(dataType: Casts) returns it. */
export interface WCLCastEvent {
  timestamp: number;
  type: string;
  sourceID: number;
  targetID?: number;
  abilityGameID: number;
}

export type TimelineRowKind = "cast" | "idle" | "death";

export interface TimelineRow {
  kind: TimelineRowKind;
  /** Milliseconds relative to the fight's own start (never report start). */
  fightTimeMs: number;
  abilityGameID?: number;
  abilityName?: string;
  abilityIcon?: string;
  targetName?: string;
  idleMs?: number;
}

export interface TimelineAbilityCount {
  abilityGameID: number;
  abilityName: string;
  abilityIcon?: string;
  count?: number;
}

export interface CastTimelineResult {
  encounterName: string;
  fightDuration: number;
  playerName: string;
  rows: TimelineRow[];
  abilityCounts: TimelineAbilityCount[];
  idleThresholdMs: number;
  truncated: boolean;
  castCount: number;
}

export interface TimelineRequest {
  reportCode: string;
  fightId: number;
  sourceId: number;
}

// ─── Top N Player Types ─────────────────────────────────────────────

export interface TopPlayerFullData {
  name: string;
  ranking: WCLRanking;
  duration: number;
  throughputEntries: WCLDamageEntry[];
  buffEntries: WCLBuffEntry[];
  castEntries: WCLCastEntry[];
  /** Gear, buffs and talents at the pull of the ranked kill. */
  combatantInfo?: WCLCombatantInfoEvent;
  /** Populated only on the healer fetch path — WCLRanking carries no overheal/uptime fields (RESEARCH.md Pitfall 2). */
  healerRow?: HealerTableRow;
}

export interface TalentConsensusEntry {
  name: string;
  id: number;
  percentage: number;
  playerHasTalent: boolean;
}

export interface TalentConsensusAnalysis {
  talents: TalentConsensusEntry[];
  sampleSize: number;
  matchPercentage: number;
}

export interface GearPopularityItem {
  id: number;
  name: string;
  icon: string;
  quality: string;
  count: number;
  percentage: number;
}

export interface GearSlotPopularity {
  slot: number;
  slotName: string;
  playerItemId: number | null;
  playerItemName: string | null;
  playerUsesPopular: boolean;
  items: GearPopularityItem[];
  totalPlayers: number;
}

export interface GearPopularityAnalysis {
  slots: GearSlotPopularity[];
  sampleSize: number;
  popularMatchCount: number;
  totalSlots: number;
}

export interface TopEnchant {
  name: string;
  /** How many of the players looked at have it. */
  count: number;
  isPlayers: boolean;
}

export interface TopEnchantsAnalysis {
  /** Most used first. A slot nobody enchants isn't listed. */
  slots: { slot: number; enchants: TopEnchant[] }[];
  /** The players looked at. */
  sampleSize: number;
}

export interface AbilityPriorityEntry {
  name: string;
  guid: number;
  icon: string;
  playerShare: number;
  avgTopShare: number;
  minTopShare: number;
  maxTopShare: number;
  shareDeviation: number;
  rank: number;
  playerRank: number;
}

export interface MetricPercentile {
  metric: string;
  label: string;
  playerValue: number;
  topAvgValue: number;
  percentile: number;
  grade: string;
  description: string;
}

export interface MetricPercentileAnalysis {
  metrics: MetricPercentile[];
  overallScore: number;
  overallGrade: string;
}

// ─── Analysis Types ──────────────────────────────────────────────────

export interface DpsComparison {
  playerDps: number;
  /** Median of the ranked parses fetched (the encounter's top 100), not of everyone. */
  medianDps: number;
  topDps: number;
  /** Warcraft Logs' own percentile for this parse; null when it is not ranked (wipes, private logs). */
  percentile: number | null;
  /** Ranked parses behind medianDps and topDps; 0 means there was nothing to compare with. */
  sampleSize: number;
  gapToMedian: number;
  gapToTop: number;
  fightDuration: number;
}

export interface GearSlotComparison {
  slot: number;
  slotName: string;
  playerItem: WCLGearItem | null;
  topItem: WCLGearItem | null;
  isSame: boolean;
  playerEnchant: string | null;
  missingEnchant: boolean;
}

export interface GearAnalysis {
  slots: GearSlotComparison[];
  playerAvgIlvl: number;
  missingEnchants: number;
}

export interface TalentDiff {
  name: string;
  guid: number;
  playerPoints: number;
  topPoints: number;
  diff: number;
}

export interface TalentTreeSummary {
  playerDistribution: number[]; // e.g. [40, 0, 21]
  topDistribution: number[];
  treeNames: string[]; // e.g. ["Affliction", "Demonology", "Destruction"]
}

export interface TalentAnalysis {
  /** Talents that differ; empty where logs record only points per tree. */
  diffs: TalentDiff[];
  playerSpec: string;
  /** The ranked player whose build is closest to this one; null when none could be compared. */
  topPlayer: { name: string; spec: string } | null;
  /** Share of points spent in the same place as that player, 0-100. */
  matchPercentage: number | null;
  /** Points spent somewhere else than that player. */
  totalDiffs: number;
  /** Set for games with three-tree classes. */
  treeSummary?: TalentTreeSummary;
}

export interface BuffComparison {
  name: string;
  guid: number;
  icon: string;
  playerUptime: number;
  topUptime: number;
  gap: number;
  isMissing: boolean;
}

export interface BuffAnalysis {
  buffs: BuffComparison[];
  missingBuffs: string[];
  lowUptimeBuffs: string[];
}

export interface CastComparison {
  name: string;
  guid: number;
  icon: string;
  playerCasts: number;
  playerCpm: number;
  topCasts: number;
  topCpm: number;
  cpmDiff: number;
}

export interface CastAnalysis {
  casts: CastComparison[];
  playerActiveTime: number;
  topActiveTime: number;
}

export interface AbilityShare {
  name: string;
  guid: number;
  icon: string;
  playerShare: number;
  topShare: number;
  playerTotal: number;
  topTotal: number;
}

export interface ImprovementSuggestion {
  category: "dps" | "hps" | "gear" | "consumables" | "casts" | "healing";
  priority: "high" | "medium" | "low";
  title: string;
  description: string;
  estimatedImpact?: string;
}

export interface AnalysisResult {
  gameVersion: GameVersionId;
  playerName: string;
  playerClass: string;
  playerSpec: string;
  playerRole: "dps" | "healer";
  encounterName: string;
  fightDuration: number;
  dps: DpsComparison;
  gear: GearAnalysis;
  talents: TalentAnalysis;
  buffs: BuffAnalysis;
  casts: CastAnalysis;
  abilities: AbilityShare[];
  suggestions: ImprovementSuggestion[];
  consumables: ConsumableStatus;
  topPlayerName: string;
  topPlayerNames: string[];
  topPlayersCount: number;
  talentConsensus: TalentConsensusAnalysis;
  gearPopularity: GearPopularityAnalysis;
  topEnchants: TopEnchantsAnalysis;
  abilityPriority: AbilityPriorityEntry[];
  metricPercentiles: MetricPercentileAnalysis;
  /** Set only when playerRole is "healer" — effective HPS, overheal and uptime vs top healers. */
  healer?: HealerComparison;
}

// ─── Raid Overview (RPB) Types ───────────────────────────────────────

export type RaidRole = "Tank" | "Healer" | "Caster" | "Physical";

export interface ConsumableStatus {
  /** A flask, or the elixirs that stand in for one in the raid's game. */
  flask: boolean;
  food: boolean;
  /** Null where the game has no oils, stones or other weapon buffs. */
  weaponEnhancement: boolean | null;
}

export interface DeathDetail {
  playerName: string;
  playerClass: string;
  sourceId: number;
  /** Milliseconds into the fight when the death occurred */
  fightTimeMs: number;
  /** Damage snapshot at death */
  damage: number;
  /** Healing snapshot at death */
  healing: number;
}

export interface RaidPlayerMetrics {
  sourceId: number;
  name: string;
  className: string;
  spec: string;
  role: RaidRole;
  throughput: number; // DPS or HPS
  deaths: number;
  deathDetails: DeathDetail[];
  avoidableDamage: number;
  activityPercent: number;
  consumables: ConsumableStatus;
  missingEnchants: number;
  avgItemLevel: number;
}

export interface RaidBuffCoverage {
  buffName: string;
  /** Which class provides this buff */
  providedBy: string;
  /** Whether the raid has at least one player of the providing class */
  available: boolean;
  /** Names of players who can provide this buff */
  providers: string[];
}

export interface HealerMetrics {
  sourceId: number;
  name: string;
  className: string;
  spec: string;
  hps: number;
  totalHealing: number;
  overhealPercent: number;
  activityPercent: number;
}

export interface RaidOverviewResult {
  gameVersion: GameVersionId;
  encounterName: string;
  fightDuration: number;
  players: RaidPlayerMetrics[];
  /** All deaths in chronological order across all players */
  deathTimeline: DeathDetail[];
  /** Raid-wide buff coverage based on class composition */
  raidBuffCoverage: RaidBuffCoverage[];
  /** Healer-specific metrics */
  healerMetrics: HealerMetrics[];
}

// ─── Awards Types (lib/awards-engine.ts) ─────────────────────────────

export interface AwardWinner {
  name: string;
  className: string;
  sourceId: number;
}

/** `praise` for a positive award, `jab` for a gentle roast (D-01). */
export type AwardTone = "praise" | "jab";

export interface AwardRow {
  id: string;
  title: string;
  icon: string;
  /** The game icon that stands for it, by its name on Wowhead. */
  gameIcon: string;
  priority: number;
  tone: AwardTone;
  winners: AwardWinner[];
  /** Winners beyond MAX_WINNER_NAMES, truncated from the `winners` list. */
  extraWinnerCount: number;
  /** The stat that earned the award, e.g. "0:42 in" or "no flask". */
  stat: string;
}

export interface AwardsResult {
  encounterName: string;
  /** Null when the caller has no fight outcome — the card renders no Kill/Wipe pill. */
  outcome: { kill: boolean; bossPercentage: number } | null;
  awards: AwardRow[];
}

// ─── Healer Metrics Types ─────────────────────────────────────────────
// HealerTableRow narrows the un-scoped per-player Healing row (`healingByPlayer`
// in lib/wcl-queries.ts) to what the shared healer helper reads — the scoped
// table lacks activeTime (README.md A3).

export interface HealerTableRow {
  id: number;
  name?: string;
  total: number;
  overheal?: number;
  activeTime: number;
}

export interface HealerMetricsComputed {
  effectiveHps: number;
  overhealPercent: number;
  activityPercent: number;
  /** False when the player recorded no healing — render an em dash, not a zero that looks measured. */
  hasHealing: boolean;
}

export interface HealerComparison {
  effectiveHps: number;
  overhealPercent: number;
  activityPercent: number;
  topOverhealPercent: number;
  topActivityPercent: number;
  topSampleCount: number;
  /** False when the player recorded no healing this fight — render an em dash, not a measured-looking zero. */
  hasHealing: boolean;
}

// ─── Request / Response Types ────────────────────────────────────────

export interface AnalyzeRequest {
  reportCode: string;
  fightId: number;
  sourceId: number;
}

export interface ParsedWCLUrl {
  code: string;
  fightId?: number;
  /** The link said `fight=last`, which names no pull by number. */
  lastFight?: true;
  sourceId?: number;
}

export interface ReportMeta {
  title: string;
  owner: string;
  zone: string;
  /** Which game the report is from (lib/game-versions.ts). */
  gameVersion: GameVersionId;
  /** The guild it was logged for, and its page on ParseForge. */
  guild?: { name: string; path: string };
  fights: Array<{
    id: number;
    name: string;
    encounterID: number;
    kill: boolean;
    difficulty: number;
    bossPercentage: number;
    duration: number;
  }>;
  /** Who was in a boss pull, not everyone the log saw. */
  players: Array<{
    id: number;
    name: string;
    type: string;
    subType: string;
    icon: string;
  }>;
}

// ─── Report Rankings Blob Types (R0-3) ───────────────────────────────
// Describes `reportData.report.rankings(fightIDs:)` — the per-report parse
// blob returned for one report/fight combination. This is deliberately NOT
// an extension of `WCLRanking`/`WCLRankingsData` above: those describe the
// `characterRankings` boss-leaderboard query, a different WCL query that
// shares no fields with this one. Every field name below was verified
// against the recorded response in lib/__fixtures__/rankings-report.json
// (recorded 2026-09-20) — not against PARSEFORGE-RANKINGS-SPEC.md alone —
// see lib/rankings/parse-lens.ts, the sole consumer of this type.

export interface RankingsCharacterServer {
  id: number;
  name: string;
  region: string;
}

export interface RankingsCharacterEntry {
  id: number;
  name: string;
  server: RankingsCharacterServer;
  class: string;
  spec: string;
  amount: number;
  bracketData: number;
  bracket: number;
  rank: string;
  best: string;
  totalParses: number;
  rankPercent: number | null;
  /** Absent from every character row in the 2026-09-20 recording
   *  (lib/__fixtures__/README.md) — honour it when a future recording
   *  includes it, never assume it is always present or always absent. */
  hidden?: boolean;
}

export interface RankingsRoleGroup {
  name: string;
  characters: RankingsCharacterEntry[];
}

export interface RankingsRoles {
  tanks: RankingsRoleGroup;
  healers: RankingsRoleGroup;
  dps: RankingsRoleGroup;
}

export interface RankingsSpeedExecution {
  rank: string;
  best: string;
  totalParses: number;
  rankPercent: number | null;
}

export interface ReportRankingEntry {
  fightID: number;
  partition: number;
  zone: number;
  encounter: { id: number; name: string };
  difficulty: number;
  size: number;
  /** WCL returns this as 0/1, not a boolean — see the recorded fixture. */
  kill: number;
  duration: number;
  bracketData: number;
  deaths: number;
  damageTakenExcludingTanks: number;
  roles: RankingsRoles;
  bracket: number;
  /** Character ids blacklisted from this entry's rankings (e.g. "gaming" the parse — RANKINGS-SPEC.md §4.3). */
  reportsBlacklistForCharacters: number[];
  speed: RankingsSpeedExecution;
  execution: RankingsSpeedExecution;
}

/** The top-level shape of `reportData.report.rankings`. */
export interface ReportRankingsBlob {
  data: ReportRankingEntry[];
}
