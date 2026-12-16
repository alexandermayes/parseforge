import type {
  RaidPlayerMetrics,
  RaidOverviewResult,
  RaidBuffCoverage,
  DeathDetail,
  WCLPlayerDetails,
  WCLCombatantInfoEvent,
} from "./wcl-types";
import { ROLE_SORT_ORDER } from "./constants";
import { consumableStatus, missingEnchantSlots, pullAuraIds, wornItems } from "./combatant";
import { getGameVersion, type GameVersionId } from "./game-versions";
import { parsePlayerSpec, playerRole } from "./wcl-helpers";
import { computeHealerMetrics } from "./healer-metrics";

// ─── WCL table entry shapes (fight-wide, per-player rows) ───────────

interface DamageTableEntry {
  id: number;
  name: string;
  type: string;
  icon: string;
  total: number;
  overheal?: number;
  activeTime: number;
  activeTimeReduced: number;
}

interface DeathTableEntry {
  id: number;
  name: string;
  type: string;
  icon: string;
  timestamp?: number;
  damage: { total: number };
  healing: { total: number };
}

interface DamageTakenTableEntry {
  id: number;
  name: string;
  type: string;
  icon: string;
  total: number;
}

// ─── Input types for the engine ─────────────────────────────────────

export interface DeathEvent {
  timestamp: number;
  type: string;
  /** Whoever died. A death event's sourceID is the environment (-1), not a player. */
  targetID?: number;
  sourceID?: number;
  /** A hunter's Feign Death, logged as a death. */
  feign?: boolean;
}

export interface RaidOverviewInput {
  gameVersion: GameVersionId;
  playerDetails: WCLPlayerDetails[];
  damageEntries: DamageTableEntry[];
  healingEntries: DamageTableEntry[];
  deathEntries: DeathTableEntry[];
  damageTakenEntries: DamageTakenTableEntry[];
  combatantInfoEvents: WCLCombatantInfoEvent[];
  deathEvents?: DeathEvent[];
  fightDuration: number;
  fightStartTime: number;
  encounterName: string;
}

// ─── Gear analysis ──────────────────────────────────────────────────

function computeAvgItemLevel(
  combatantInfo: WCLCombatantInfoEvent | undefined
): number {
  const levels = wornItems(combatantInfo?.gear)
    .map(({ item }) => item.itemLevel ?? 0)
    .filter((level) => level > 0);
  if (levels.length === 0) return 0;
  return Math.round(levels.reduce((sum, level) => sum + level, 0) / levels.length);
}

// ─── Raid buff coverage ─────────────────────────────────────────────

const RAID_BUFF_PROVIDERS: Array<{ buffName: string; classes: readonly string[] }> = [
  { buffName: "Mark of the Wild", classes: ["Druid"] },
  { buffName: "Power Word: Fortitude", classes: ["Priest"] },
  { buffName: "Arcane Intellect", classes: ["Mage"] },
  { buffName: "Blessing of Kings", classes: ["Paladin"] },
  { buffName: "Blessing of Might", classes: ["Paladin"] },
  { buffName: "Battle Shout", classes: ["Warrior"] },
  { buffName: "Shadow Protection", classes: ["Priest"] },
];

function raidBuffProviders(gameVersion: GameVersionId) {
  const { raidHasteClasses } = getGameVersion(gameVersion);
  if (raidHasteClasses.length === 0) return RAID_BUFF_PROVIDERS;
  return [...RAID_BUFF_PROVIDERS, { buffName: "Heroism / Bloodlust", classes: raidHasteClasses }];
}

function analyzeRaidBuffCoverage(
  playerDetails: WCLPlayerDetails[],
  gameVersion: GameVersionId,
): RaidBuffCoverage[] {
  const classPlayers = new Map<string, string[]>();
  for (const p of playerDetails) {
    const cls = p.type;
    const existing = classPlayers.get(cls);
    if (existing) {
      existing.push(p.name);
    } else {
      classPlayers.set(cls, [p.name]);
    }
  }

  return raidBuffProviders(gameVersion).map((buff) => {
    const providers: string[] = [];
    for (const cls of buff.classes) {
      const players = classPlayers.get(cls);
      if (players) providers.push(...players);
    }
    return {
      buffName: buff.buffName,
      providedBy: buff.classes.join(" / "),
      available: providers.length > 0,
      providers,
    };
  });
}

// ─── Main engine function ───────────────────────────────────────────

export function buildRaidOverview(input: RaidOverviewInput): RaidOverviewResult {
  const {
    gameVersion,
    playerDetails,
    damageEntries,
    healingEntries,
    deathEntries,
    damageTakenEntries,
    combatantInfoEvents,
    deathEvents,
    fightDuration,
    fightStartTime,
    encounterName,
  } = input;

  const durationSec = fightDuration / 1000;

  // Index combatant info by sourceID
  const combatantInfoBySource = new Map<number, WCLCombatantInfoEvent>();
  for (const event of combatantInfoEvents) {
    combatantInfoBySource.set(event.sourceID, event);
  }

  // Index damage done by player ID (from damage table entries)
  const damageById = new Map<number, DamageTableEntry>();
  for (const entry of damageEntries) {
    damageById.set(entry.id, entry);
  }

  // Index healing by player ID
  const healingById = new Map<number, DamageTableEntry>();
  for (const entry of healingEntries) {
    healingById.set(entry.id, entry);
  }

  // Build death details per player and global timeline
  const deathDetailsById = new Map<number, DeathDetail[]>();
  const deathTimeline: DeathDetail[] = [];

  // Build a name/class lookup from playerDetails
  const playerInfoById = new Map<number, { name: string; className: string }>();
  for (const p of playerDetails) {
    playerInfoById.set(p.id, { name: p.name, className: p.type });
  }

  const recordDeath = (detail: DeathDetail) => {
    const existing = deathDetailsById.get(detail.sourceId);
    if (existing) existing.push(detail);
    else deathDetailsById.set(detail.sourceId, [detail]);
    deathTimeline.push(detail);
  };

  for (const event of deathEvents ?? []) {
    const info = event.targetID != null ? playerInfoById.get(event.targetID) : undefined;
    if (!info || event.feign) continue; // pets and NPCs die too
    recordDeath({
      playerName: info.name,
      playerClass: info.className,
      sourceId: event.targetID!,
      fightTimeMs: event.timestamp - fightStartTime,
      damage: 0,
      healing: 0,
    });
  }

  // No usable events: the deaths table still says who died.
  if (deathTimeline.length === 0) {
    for (const death of deathEntries) {
      const info = playerInfoById.get(death.id);
      recordDeath({
        playerName: info?.name ?? death.name,
        playerClass: info?.className ?? death.type,
        sourceId: death.id,
        fightTimeMs: death.timestamp != null ? Math.max(0, death.timestamp - fightStartTime) : 0,
        damage: death.damage?.total ?? 0,
        healing: death.healing?.total ?? 0,
      });
    }
  }

  // Sort timeline chronologically
  deathTimeline.sort((a, b) => a.fightTimeMs - b.fightTimeMs);

  // Index damage taken by player ID
  const damageTakenById = new Map<number, number>();
  for (const entry of damageTakenEntries) {
    damageTakenById.set(entry.id, (damageTakenById.get(entry.id) ?? 0) + entry.total);
  }

  // Build metrics for each player
  const players: RaidPlayerMetrics[] = [];

  for (const player of playerDetails) {
    const className = player.type;
    const spec = parsePlayerSpec(player);

    const role = playerRole(player);
    const isHealer = role === "Healer";

    // For healers, use HPS; for everyone else, use DPS
    let throughput: number;
    let activityPercent: number;

    if (isHealer) {
      const healEntry = healingById.get(player.id);
      const healerRowMetrics = computeHealerMetrics(healEntry, fightDuration);
      throughput = healerRowMetrics.effectiveHps;
      activityPercent = healerRowMetrics.activityPercent;
    } else {
      const dmgEntry = damageById.get(player.id);
      throughput = dmgEntry && durationSec > 0 ? dmgEntry.total / durationSec : 0;
      activityPercent = dmgEntry && fightDuration > 0
        ? Math.min(100, (dmgEntry.activeTime / fightDuration) * 100)
        : 0;
    }

    const combatantInfo = combatantInfoBySource.get(player.id);

    const playerDeaths = deathDetailsById.get(player.id) ?? [];

    players.push({
      sourceId: player.id,
      name: player.name,
      className,
      spec,
      role,
      throughput: Math.round(throughput),
      deaths: playerDeaths.length,
      deathDetails: playerDeaths,
      avoidableDamage: damageTakenById.get(player.id) ?? 0,
      activityPercent: Math.round(activityPercent * 10) / 10,
      consumables: consumableStatus(gameVersion, pullAuraIds(combatantInfo), combatantInfo?.gear),
      missingEnchants: missingEnchantSlots(gameVersion, combatantInfo?.gear).length,
      avgItemLevel: computeAvgItemLevel(combatantInfo),
    });
  }

  // Sort: role order, then throughput descending within each role
  players.sort((a, b) => {
    const roleDiff = ROLE_SORT_ORDER[a.role] - ROLE_SORT_ORDER[b.role];
    if (roleDiff !== 0) return roleDiff;
    return b.throughput - a.throughput;
  });

  const raidBuffCoverage = analyzeRaidBuffCoverage(playerDetails, gameVersion);

  // Build healer-specific metrics
  const healerMetrics: import("./wcl-types").HealerMetrics[] = [];
  for (const player of playerDetails) {
    if (playerRole(player) !== "Healer") continue;
    const spec = parsePlayerSpec(player);

    // Emit the row even when no healing entry exists (e.g. a healer dead at
    // the pull) rather than skipping it — computeHealerMetrics zeros out
    // safely, and totalHealing staying 0 is what the panel reads to render
    // an em dash instead of a measured-looking zero.
    const healEntry = healingById.get(player.id);
    const metrics = computeHealerMetrics(healEntry, fightDuration);

    healerMetrics.push({
      sourceId: player.id,
      name: player.name,
      className: player.type,
      spec,
      hps: metrics.effectiveHps,
      totalHealing: healEntry?.total ?? 0,
      overhealPercent: metrics.overhealPercent,
      activityPercent: metrics.activityPercent,
    });
  }

  // Sort healers by HPS descending
  healerMetrics.sort((a, b) => b.hps - a.hps);

  return {
    gameVersion,
    encounterName,
    fightDuration,
    players,
    deathTimeline,
    raidBuffCoverage,
    healerMetrics,
  };
}
