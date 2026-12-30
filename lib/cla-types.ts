import type { ConsumableCategory } from "./cla-constants";
import type { GameVersionId } from "./game-versions";
import type { RaidRole } from "./wcl-types";

// ─── CLA Response ───────────────────────────────────────────────────

export interface CLAResult {
  gameVersion: GameVersionId;
  fights: CLAFightMeta[];
  players: CLAPlayerResult[];
}

export interface CLAFightMeta {
  id: number;
  name: string;
  duration: number; // ms
}

// ─── Per-Player Results ─────────────────────────────────────────────

export interface CLAPlayerResult {
  sourceId: number;
  name: string;
  className: string;
  spec: string;
  role: RaidRole;
  fightData: CLAPlayerFightData[];
  consumableCheck: CLAConsumableCheck;
  gearIssues: CLAGearIssue[];
  gearSnapshot: CLAGearSlot[];
  classBuffs: CLAClassBuff[];
  talentIssue: { expected: number; actual: number } | null;
}

// ─── Class Buff Audit ──────────────────────────────────────────────

export interface CLAClassBuff {
  buffFamily: string;
  present: boolean;
  spellId: number;
  spellName: string;
  /** "unknown": absent from a log that does not reliably record it. */
  severity: "ok" | "missing" | "warning" | "unknown";
  reason: string;
}

export interface CLAPlayerFightData {
  fightId: number;
  consumables: CLAConsumableRow;
}

// ─── Consumable Tracking ────────────────────────────────────────────

export interface CLAConsumableRow {
  flask: CLAConsumableDetail;
  battleElixir: CLAConsumableDetail;
  guardianElixir: CLAConsumableDetail;
  /** Every elixir, in games without a battle / guardian split; empty in the rest. */
  elixirs: CLAConsumableDetail[];
  food: CLAConsumableDetail;
  weaponEnhancement: CLAConsumableDetail;
  scrolls: CLAConsumableDetail[];
  averageUptime: number; // 0-100
}

export interface CLAConsumableDetail {
  present: boolean;
  uptimePercent: number; // 0-100
  spellId: number;
  spellName: string;
  isSuboptimal: boolean;
  suboptimalReason: string;
}

// ─── Consumable Tracker ─────────────────────────────────────────────

export type ConsumableNeedKey =
  | "flask"
  | "elixirs"
  | "battle"
  | "guardian"
  | "strength"
  | "agility"
  | "strengthOrAgility"
  | "attackPower"
  | "spellPower"
  | "healing"
  | "manaRegen"
  | "crit"
  | "health"
  | "armor"
  | "food"
  | "weapon";

/** Something this raider's spec can get from a consumable. */
export interface CLAConsumableNeed {
  key: ConsumableNeedKey;
  label: string;
  /** Going without is a gap, as on the audit's stage. The rest is up to them. */
  expected: boolean;
  /** What most others in this log used for it. Null when nobody used anything that suits the spec. */
  example: string | null;
}

export interface CLAUsedConsumable {
  name: string;
  /** 0 for an oil, stone or poison, which is an enchant on the weapon. */
  spellId: number;
  icon: string;
  category: ConsumableCategory;
  /** "25 agility, 2% crit". Empty where the game's data doesn't say. */
  gives: string;
  covers: ConsumableNeedKey[];
  fightIds: number[];
  /** The elixir that gives as much of everything this one does, on every pull they had both. */
  outdoneBy: string | null;
}

export interface CLAConsumableCheck {
  needs: CLAConsumableNeed[];
  /** Everything they had up, most pulls first. */
  used: CLAUsedConsumable[];
}

// ─── Gear Issues ────────────────────────────────────────────────────

export type GearIssueSeverity = "error" | "warning" | "info";
export type GearIssueType = "missing_enchant" | "missing_gem" | "empty_socket" | "low_ilvl" | "missing_weapon_enhancement" | "wrong_gem_type";

export interface CLAGearIssue {
  slotIndex: number;
  slotName: string;
  itemId: number;
  itemName: string;
  issueType: GearIssueType;
  severity: GearIssueSeverity;
  description: string;
}

// ─── Gear Snapshot ──────────────────────────────────────────────────

export interface CLAGearSlot {
  slotIndex: number;
  slotName: string;
  itemId: number;
  itemName: string;
  itemLevel: number;
  enchantId: number;
  enchantName: string;
  gems: Array<{ id: number; itemLevel: number; name?: string }>;
  wowheadUrl: string;
}
