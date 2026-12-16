/** Which game a report comes from, e.g. "forever" or "tbc" (the site's lib/game-versions.ts). */
export type GameVersionId = string;

export interface ReportFight {
  id: number;
  name: string;
  kill: boolean;
  difficulty: number;
  bossPercentage: number;
  duration: number;
}

export interface ReportPlayer {
  id: number;
  name: string;
  type: string;
  subType: string;
  icon: string;
}

export interface ReportMeta {
  title: string;
  owner: string;
  zone: string;
  fights: ReportFight[];
  players: ReportPlayer[];
}

export type RaidRole = "Tank" | "Healer" | "Caster" | "Physical";

export interface ConsumableStatus {
  flask: boolean;
  food: boolean;
  /** Null where the game has no weapon buffs to check. */
  weaponEnhancement: boolean | null;
}

export interface RaidPlayerMetrics {
  sourceId: number;
  name: string;
  className: string;
  spec: string;
  role: RaidRole;
  throughput: number;
  deaths: number;
  avoidableDamage: number;
  activityPercent: number;
  consumables: ConsumableStatus;
  missingEnchants: number;
  avgItemLevel: number;
}

export interface RaidOverviewResult {
  gameVersion: GameVersionId;
  encounterName: string;
  fightDuration: number;
  players: RaidPlayerMetrics[];
}

export interface DpsData {
  playerDps: number;
  medianDps: number;
  topDps: number;
  /** Null when Warcraft Logs has not ranked this parse (a wipe, or a very new kill). */
  percentile: number | null;
  /** Ranked parses behind medianDps and topDps. */
  sampleSize: number;
  gapToMedian: number;
  gapToTop: number;
  fightDuration: number;
}

export interface GearData {
  playerAvgIlvl: number;
  missingEnchants: number;
}

export interface ImprovementSuggestion {
  category: string;
  priority: "high" | "medium" | "low";
  title: string;
  description: string;
  estimatedImpact?: string;
}

export interface MetricPercentile {
  metric: string;
  label: string;
  playerValue: number;
  topAvgValue: number;
  percentile: number;
  grade: "S" | "A" | "B" | "C" | "D";
  description: string;
}

export interface AnalysisResult {
  gameVersion: GameVersionId;
  playerName: string;
  playerClass: string;
  playerSpec: string;
  playerRole: "dps" | "healer";
  encounterName: string;
  fightDuration: number;
  dps: DpsData;
  gear: GearData;
  consumables: ConsumableStatus;
  suggestions: ImprovementSuggestion[];
  topPlayerName: string;
  metricPercentiles: {
    metrics: MetricPercentile[];
    overallScore: number;
    overallGrade: "S" | "A" | "B" | "C" | "D";
  };
}
