import { GEAR_SLOTS, CLASS_TALENT_TREES, getPerformanceGrade } from "./constants";
import { CLASS_BUFF_FAMILIES } from "./cla-constants";
import {
  consumableStatus,
  pullAuraIds,
  rankedTalents,
  talentDistribution,
  wornItems,
} from "./combatant";
import { getGameData } from "./game-data";
import { getGameVersion, type GameVersionId } from "./game-versions";
import {
  AnalysisResult,
  ConsumableStatus,
  DpsComparison,
  GearAnalysis,
  GearSlotComparison,
  TalentAnalysis,
  TalentDiff,
  BuffAnalysis,
  BuffComparison,
  CastAnalysis,
  CastComparison,
  AbilityShare,
  ImprovementSuggestion,
  WCLGearItem,
  WCLTalent,
  WCLDamageEntry,
  WCLBuffEntry,
  WCLCastEntry,
  WCLRanking,
  WCLRankingGearItem,
  WCLCombatantInfoEvent,
  TopPlayerFullData,
  TalentConsensusEntry,
  TalentConsensusAnalysis,
  GearPopularityItem,
  GearSlotPopularity,
  GearPopularityAnalysis,
  TopEnchantsAnalysis,
  AbilityPriorityEntry,
  MetricPercentile,
  MetricPercentileAnalysis,
  HealerComparison,
} from "./wcl-types";

// ─── Junk / internal spell filter ────────────────────────────────────
// Spell IDs that are internal WoW spells, deprecated abilities, or logging
// artefacts that should never appear in player-facing analysis. Also read by
// the cast timeline (plan 02-02), which reuses this exact exclusion set
// rather than declaring a second copy of the same spell ids (D-04).
export const JUNK_SPELL_IDS = new Set([
  1,   // Word of Recall (OLD) — internal hearthstone
  2,   // Word of Recall (OLD) — rank 2 variant
  3,   // Word of Recall (OLD) — rank 3 variant
]);

/** Returns true if a damage entry is a junk/internal spell that should be hidden. */
export function isJunkSpell(entry: { guid: number; name: string }): boolean {
  return JUNK_SPELL_IDS.has(entry.guid) || entry.name.includes("(OLD)");
}

// ─── DPS Comparison ──────────────────────────────────────────────────

export function analyzeDps(
  playerDamage: number,
  fightDuration: number,
  rankings: WCLRanking[],
  percentile: number | null = null
): DpsComparison {
  const playerDps = playerDamage / (fightDuration / 1000);
  const dpsValues = rankings.map((r) => r.amount).sort((a, b) => a - b);

  const medianDps =
    dpsValues.length > 0
      ? dpsValues[Math.floor(dpsValues.length / 2)]
      : playerDps;

  const topDps = dpsValues.length > 0 ? dpsValues[dpsValues.length - 1] : playerDps;

  return {
    playerDps: Math.round(playerDps),
    medianDps: Math.round(medianDps),
    topDps: Math.round(topDps),
    percentile: percentile === null ? null : Math.floor(percentile),
    sampleSize: dpsValues.length,
    gapToMedian: medianDps > 0 ? Math.round(((medianDps - playerDps) / medianDps) * 100) : 0,
    gapToTop: topDps > 0 ? Math.round(((topDps - playerDps) / topDps) * 100) : 0,
    fightDuration,
  };
}

// ─── Gear Comparison ─────────────────────────────────────────────────

// Player gear comes from CombatantInfo events and carries its slot. Rankings
// gear is a full array indexed by slot: {name, quality (string), id, icon}.

export function analyzeGear(
  gameVersion: GameVersionId,
  playerGear: WCLGearItem[],
  topRankingGear: WCLRankingGearItem[]
): GearAnalysis {
  const { enchantableSlots } = getGameVersion(gameVersion);
  const { enchantNames } = getGameData(gameVersion);
  const worn = wornItems(playerGear);
  const playerGearBySlot = new Map(worn.map(({ slot, item }) => [slot, item]));
  const topGearBySlot = new Map(wornItems(topRankingGear).map(({ slot, item }) => [slot, item]));

  let missingEnchants = 0;
  const slots: GearSlotComparison[] = [];

  for (const [slotId, slotName] of Object.entries(GEAR_SLOTS)) {
    const slot = parseInt(slotId);
    if (slot === 3 || slot === 18) continue; // Skip Shirt & Tabard
    const playerItem = playerGearBySlot.get(slot) ?? null;
    const topItem = topGearBySlot.get(slot) ?? null;

    // Prefer the enchant name Warcraft Logs sent, then our own data
    const enchantId = playerItem?.permanentEnchant;
    const playerEnchant = enchantId
      ? (playerItem.permanentEnchantName ?? enchantNames.get(enchantId) ?? "Enchanted")
      : null;

    const missingEnchant = enchantableSlots.has(slot) && playerItem !== null && !enchantId;
    if (missingEnchant) missingEnchants++;

    slots.push({
      slot,
      slotName,
      playerItem,
      topItem: topItem && {
        id: topItem.id,
        slot,
        quality: topItem.quality,
        icon: topItem.icon,
        name: topItem.name,
      },
      isSame: playerItem !== null && playerItem.id === topItem?.id,
      playerEnchant,
      missingEnchant,
    });
  }

  const ilvls = worn.map(({ item }) => item.itemLevel ?? 0).filter((ilvl) => ilvl > 0);

  return {
    slots,
    playerAvgIlvl:
      ilvls.length > 0 ? Math.round(ilvls.reduce((a, b) => a + b, 0) / ilvls.length) : 0,
    missingEnchants,
  };
}

// ─── Talent Comparison ───────────────────────────────────────────────

/** A talent build as points by key: per talent where logs list talents, per tree where they do not. */
interface TalentBuild {
  points: Map<number, number>;
  names: Map<number, string>;
}

function sumPoints(points: Map<number, number>): number {
  return [...points.values()].reduce((sum, p) => sum + p, 0);
}

/** A build read from a pull, or null when the log does not record one. */
function buildFromPull(
  gameVersion: GameVersionId,
  className: string,
  info: WCLCombatantInfoEvent | undefined
): TalentBuild | null {
  const ranked = rankedTalents(gameVersion, info);
  if (ranked.length > 0) {
    return {
      points: new Map(ranked.map((t) => [t.id, t.rank])),
      names: new Map(ranked.map((t) => [t.id, t.name])),
    };
  }
  const distribution = talentDistribution(gameVersion, info);
  if (!distribution) return null;
  const treeNames = CLASS_TALENT_TREES[className] ?? [];
  return {
    points: new Map(distribution.map((points, tree) => [tree, points])),
    names: new Map(distribution.map((_, tree) => [tree, treeNames[tree] ?? `Tree ${tree + 1}`])),
  };
}

/** A build that is a list of one-point picks, as Mists of Pandaria records it. */
function buildFromPicks(picks: Array<{ id: number; name?: string }>): TalentBuild | null {
  const valid = picks.filter((pick) => pick.id > 0);
  if (valid.length === 0) return null;
  return {
    points: new Map(valid.map((pick) => [pick.id, 1])),
    names: new Map(valid.map((pick) => [pick.id, pick.name ?? ""])),
  };
}

/**
 * Compare a build with the ranked player whose build is closest to it. The
 * closest, not the highest ranked: specs have more than one good build, and a
 * raider running the second-best one should be compared with someone who does too.
 */
export function analyzeTalents(params: {
  gameVersion: GameVersionId;
  playerClass: string;
  playerSpec: string;
  playerInfo: WCLCombatantInfoEvent | undefined;
  playerTalents: WCLTalent[];
  topPlayersData: TopPlayerFullData[];
}): TalentAnalysis {
  const { gameVersion, playerClass, playerSpec, playerInfo, playerTalents, topPlayersData } = params;
  const { talentFormat } = getGameVersion(gameVersion);
  const isPicks = talentFormat === "picks";

  const player = isPicks
    ? buildFromPicks(playerTalents.map((t) => ({ id: t.guid, name: t.name })))
    : buildFromPull(gameVersion, playerClass, playerInfo);

  let closest: { top: TopPlayerFullData; build: TalentBuild; overlap: number; size: number } | null = null;
  if (player) {
    const playerTotal = sumPoints(player.points);
    for (const top of topPlayersData) {
      const build = isPicks
        ? buildFromPicks(top.ranking.talents ?? [])
        : buildFromPull(gameVersion, playerClass, top.combatantInfo);
      if (!build) continue;
      let overlap = 0;
      for (const [key, points] of player.points) {
        overlap += Math.min(points, build.points.get(key) ?? 0);
      }
      const size = Math.max(playerTotal, sumPoints(build.points));
      if (!closest || overlap / size > closest.overlap / closest.size) {
        closest = { top, build, overlap, size };
      }
    }
  }

  // Single talents only. Where logs hold just points per tree, treeSummary
  // already shows the whole difference.
  const diffs: TalentDiff[] = [];
  if (player && closest && talentFormat !== "trees") {
    for (const guid of new Set([...closest.build.points.keys(), ...player.points.keys()])) {
      const playerPoints = player.points.get(guid) ?? 0;
      const topPoints = closest.build.points.get(guid) ?? 0;
      if (playerPoints === topPoints) continue;
      diffs.push({
        name: player.names.get(guid) || closest.build.names.get(guid) || `Talent ${guid}`,
        guid,
        playerPoints,
        topPoints,
        diff: topPoints - playerPoints,
      });
    }
    diffs.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  }

  const playerDistribution = talentDistribution(gameVersion, playerInfo);
  const treeNames = CLASS_TALENT_TREES[playerClass] ?? [];

  return {
    diffs,
    playerSpec,
    topPlayer: closest && { name: closest.top.name, spec: closest.top.ranking.spec },
    matchPercentage: closest && Math.round((closest.overlap / closest.size) * 100),
    totalDiffs: closest ? closest.size - closest.overlap : 0,
    treeSummary: playerDistribution
      ? {
          playerDistribution,
          topDistribution:
            (closest && talentDistribution(gameVersion, closest.top.combatantInfo)) ?? [],
          treeNames: playerDistribution.map((_, i) => treeNames[i] ?? `Tree ${i + 1}`),
        }
      : undefined,
  };
}

// ─── Improvement Suggestions ─────────────────────────────────────────

// D-07: healer suggestion thresholds — relative multipliers against the top
// healers' own values, never a fixed magic percentage. These are starting
// values (chosen relative to top-healer medians) and are expected to be
// retuned against real logs once more fixture data exists.
const HEALER_OVERHEAL_RATIO = 1.3; // ~30% more overheal than top healers triggers advice
const HEALER_OVERHEAL_HIGH_RATIO = 1.5; // ~50% more overheal escalates priority to high
const HEALER_OVERHEAL_MIN_GAP_PP = 3; // absolute pp floor so a near-zero top value can't flag any nonzero overheal
const HEALER_UPTIME_RATIO = 0.9; // ~10% less uptime than top healers triggers advice
const HEALER_UPTIME_HIGH_RATIO = 0.75; // ~25% less uptime escalates priority to high
const HEALER_HPS_GAP_THRESHOLD = 10; // percent gapToTop that flags a throughput gap the other healer rules don't explain
const HEALER_HPS_GAP_HIGH_THRESHOLD = 20; // percent gapToTop that escalates priority to high

export function generateSuggestions(
  gameVersion: GameVersionId,
  dps: DpsComparison,
  gear: GearAnalysis,
  consumables: ConsumableStatus,
  casts: CastAnalysis,
  playerRole: "dps" | "healer" = "dps",
  healer?: HealerComparison
): ImprovementSuggestion[] {
  const suggestions: ImprovementSuggestion[] = [];
  const metricLabel = playerRole === "healer" ? "HPS" : "DPS";
  const metricCategory = playerRole === "healer" ? "hps" as const : "dps" as const;
  const benchmark = `the median of the top ${dps.sampleSize} ranked parses`;

  // DPS/HPS gap
  if (dps.gapToMedian > 20) {
    suggestions.push({
      category: metricCategory,
      priority: "high",
      title: `Big ${metricLabel} gap`,
      description: `Your ${metricLabel} is ${dps.gapToMedian}% below ${benchmark}.`,
      estimatedImpact: `+${Math.round(dps.medianDps - dps.playerDps)} ${metricLabel} to reach that median`,
    });
  } else if (dps.gapToMedian > 5) {
    suggestions.push({
      category: metricCategory,
      priority: "medium",
      title: `${metricLabel} gap`,
      description: `Your ${metricLabel} is ${dps.gapToMedian}% below ${benchmark}.`,
    });
  }

  // Missing enchants
  if (gear.missingEnchants > 0) {
    suggestions.push({
      category: "gear",
      priority: gear.missingEnchants > 3 ? "high" : "medium",
      title: `${gear.missingEnchants} missing enchant${gear.missingEnchants > 1 ? "s" : ""}`,
      description: `Missing on: ${gear.slots
        .filter((s) => s.missingEnchant)
        .map((s) => s.slotName)
        .join(", ")}.`,
    });
  }

  // Consumable warnings — specific and actionable
  if (!consumables.flask) {
    suggestions.push({
      category: "consumables",
      priority: "high",
      title: "No flask or elixir",
      description: getGameVersion(gameVersion).splitsElixirs
        ? "A flask, or a battle and a guardian elixir together."
        : "The log shows neither on this pull.",
    });
  }
  if (!consumables.food) {
    suggestions.push({
      category: "consumables",
      priority: "high",
      title: "No food buff",
      description: "Even cheap stat food helps.",
    });
  }
  if (consumables.weaponEnhancement === false) {
    suggestions.push({
      category: "consumables",
      priority: "medium",
      title: "No weapon buff",
      description: "An oil, sharpening stone, weightstone or your class's own weapon buff.",
    });
  }

  // Active time (ABC) — damage-dealer advice only. A healer's rotation is
  // driven by raid damage taken, not by keeping the GCD rolling, so this
  // never reaches a healer (D-07).
  if (
    playerRole !== "healer" &&
    casts.topActiveTime > 0 &&
    casts.playerActiveTime / casts.topActiveTime < 0.85
  ) {
    suggestions.push({
      category: "casts",
      priority: "high",
      title: "Low active time (ABC: Always Be Casting)",
      description:
        "You cast less often than the top players. Move early for mechanics and fill the gaps between abilities.",
    });
  }

  // Healer-only suggestions (D-07), thresholded against the top healers of
  // this player's own spec rather than a fixed constant. No comparison
  // population means no relative advice — advice relative to zero is worse
  // than no advice at all (T-02-21).
  if (playerRole === "healer" && healer && healer.hasHealing && healer.topSampleCount > 0) {
    const overhealGapPP = healer.overhealPercent - healer.topOverhealPercent;
    const overhealRatio =
      healer.topOverhealPercent > 0
        ? healer.overhealPercent / healer.topOverhealPercent
        : healer.overhealPercent > 0
          ? Infinity
          : 0;
    const overhealFires =
      overhealRatio >= HEALER_OVERHEAL_RATIO && overhealGapPP >= HEALER_OVERHEAL_MIN_GAP_PP;

    const uptimeRatio =
      healer.topActivityPercent > 0 ? healer.activityPercent / healer.topActivityPercent : 1;
    const uptimeFires = healer.topActivityPercent > 0 && uptimeRatio <= HEALER_UPTIME_RATIO;

    if (overhealFires) {
      suggestions.push({
        category: "healing",
        priority: overhealRatio >= HEALER_OVERHEAL_HIGH_RATIO ? "high" : "medium",
        title: "High overheal",
        description: `You overheal ${healer.overhealPercent}%. Top healers overheal ${healer.topOverhealPercent}%. Don't pre-cast or top off full-health targets.`,
      });
    }

    if (uptimeFires) {
      suggestions.push({
        category: "healing",
        priority: uptimeRatio <= HEALER_UPTIME_HIGH_RATIO ? "high" : "medium",
        title: "Low healing uptime",
        description: `You spend ${healer.activityPercent}% of the fight healing. Top healers spend ${healer.topActivityPercent}%. React to damage sooner and leave shorter gaps between casts.`,
      });
    }

    // Distinguishes a gear/consumables problem from a technique problem —
    // only fires when neither of the technique-shaped rules above already
    // explains the gap. Reuses the existing gapToMedian/gapToTop figures
    // rather than recomputing a gap, so this never disagrees with the
    // comparison card displaying the same number above it.
    if (!overhealFires && !uptimeFires && dps.gapToTop >= HEALER_HPS_GAP_THRESHOLD) {
      suggestions.push({
        category: "healing",
        priority: dps.gapToTop >= HEALER_HPS_GAP_HIGH_THRESHOLD ? "high" : "medium",
        title: `${metricLabel} gap behind top healers`,
        description: `${dps.gapToTop}% below top healers (${dps.playerDps} against ${dps.topDps}). Your overheal and uptime don't explain it, so check your gear and consumables first.`,
      });
    }
  }

  suggestions.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });

  return suggestions;
}

// ─── Averaged Buff Comparison (Top N) ────────────────────────────────

// Raid buffs that go up long before the pull. Where logs do not reliably record
// those, their absence says nothing about the raider.
const PRE_PULL_BUFF_IDS = new Set(
  CLASS_BUFF_FAMILIES.filter((family) => !family.castInCombat).flatMap((family) => [...family.spellIds])
);

interface BuffUptime {
  name: string;
  guid: number;
  icon: string;
  uptime: number;
}

/**
 * Uptime by buff name. The same buff has a different spell id per rank, and
 * "Well Fed" has one per food, so comparing ids would call a raider's own food
 * buff missing because the top players ate something else.
 */
function uptimeByName(
  gameVersion: GameVersionId,
  entries: WCLBuffEntry[],
  duration: number
): Map<string, BuffUptime> {
  const { recordsPrePullBuffs } = getGameVersion(gameVersion);
  const byName = new Map<string, BuffUptime>();
  if (duration <= 0) return byName;
  for (const entry of entries) {
    if (!recordsPrePullBuffs && PRE_PULL_BUFF_IDS.has(entry.guid)) continue;
    const uptime = (entry.totalUptime / duration) * 100;
    const existing = byName.get(entry.name);
    byName.set(entry.name, {
      name: entry.name,
      guid: existing?.guid ?? entry.guid,
      icon: existing?.icon ?? entry.abilityIcon,
      uptime: Math.min((existing?.uptime ?? 0) + uptime, 100),
    });
  }
  return byName;
}

export function analyzeBuffsAgainstAverage(
  gameVersion: GameVersionId,
  playerBuffs: WCLBuffEntry[],
  topPlayersData: TopPlayerFullData[],
  playerDuration: number
): BuffAnalysis {
  const N = topPlayersData.length;
  const playerByName = uptimeByName(gameVersion, playerBuffs, playerDuration);

  const aggregates = new Map<string, BuffUptime & { count: number }>();
  for (const tp of topPlayersData) {
    for (const buff of uptimeByName(gameVersion, tp.buffEntries, tp.duration).values()) {
      const existing = aggregates.get(buff.name);
      if (existing) {
        existing.uptime += buff.uptime;
        existing.count++;
      } else {
        aggregates.set(buff.name, { ...buff, count: 1 });
      }
    }
  }

  const buffs: BuffComparison[] = [];
  const missingBuffs: string[] = [];
  const lowUptimeBuffs: string[] = [];

  for (const agg of aggregates.values()) {
    // Only include buffs present in >= 2 of N players (or all if N <= 2)
    if (agg.count < Math.min(2, N)) continue;

    const avgTopUptime = agg.uptime / N;
    if (avgTopUptime < 5) continue; // skip very low uptime buffs

    const playerBuff = playerByName.get(agg.name);
    const playerUptime = playerBuff?.uptime ?? 0;
    const gap = avgTopUptime - playerUptime;

    if (!playerBuff && avgTopUptime > 20) missingBuffs.push(agg.name);
    if (playerBuff && gap > 5) lowUptimeBuffs.push(agg.name);

    buffs.push({
      name: agg.name,
      guid: playerBuff?.guid ?? agg.guid,
      icon: agg.icon,
      playerUptime: Math.round(playerUptime),
      topUptime: Math.round(avgTopUptime),
      gap: Math.round(gap),
      isMissing: !playerBuff,
    });
  }

  buffs.sort((a, b) => b.gap - a.gap);
  return { buffs: buffs.slice(0, 20), missingBuffs, lowUptimeBuffs };
}

// ─── Averaged Cast Comparison (Top N) ────────────────────────────────

export function analyzeCastsAgainstAverage(
  playerCasts: WCLCastEntry[],
  topPlayersData: TopPlayerFullData[],
  playerDuration: number
): CastAnalysis {
  const N = topPlayersData.length;
  const playerMinutes = playerDuration / 1000 / 60;

  // Aggregate CPM per ability across top players
  const castAggregates = new Map<number, { name: string; icon: string; totalCpm: number; totalCasts: number }>();
  let topTotalCpmSum = 0;

  for (const tp of topPlayersData) {
    const tpMinutes = tp.duration / 1000 / 60;
    if (tpMinutes <= 0) continue;
    let tpTotalCasts = 0;
    for (const c of tp.castEntries) {
      const cpm = c.total / tpMinutes;
      tpTotalCasts += c.total;
      const existing = castAggregates.get(c.guid);
      if (existing) {
        existing.totalCpm += cpm;
        existing.totalCasts += c.total;
      } else {
        castAggregates.set(c.guid, { name: c.name, icon: c.abilityIcon, totalCpm: cpm, totalCasts: c.total });
      }
    }
    topTotalCpmSum += tpTotalCasts / tpMinutes;
  }

  const casts: CastComparison[] = [];
  for (const pc of playerCasts) {
    const agg = castAggregates.get(pc.guid);
    const playerCpm = playerMinutes > 0 ? pc.total / playerMinutes : 0;
    const avgTopCpm = agg && N > 0 ? agg.totalCpm / N : 0;

    casts.push({
      name: pc.name,
      guid: pc.guid,
      icon: pc.abilityIcon,
      playerCasts: pc.total,
      playerCpm: Math.round(playerCpm * 10) / 10,
      topCasts: agg && N > 0 ? Math.round(agg.totalCasts / N) : 0,
      topCpm: Math.round(avgTopCpm * 10) / 10,
      cpmDiff: Math.round((avgTopCpm - playerCpm) * 10) / 10,
    });
  }

  casts.sort((a, b) => Math.abs(b.cpmDiff) - Math.abs(a.cpmDiff));

  const playerTotalCasts = playerCasts.reduce((sum, c) => sum + c.total, 0);

  return {
    casts: casts.slice(0, 20),
    playerActiveTime: playerMinutes > 0 ? playerTotalCasts / playerMinutes : 0,
    topActiveTime: N > 0 ? topTotalCpmSum / N : 0,
  };
}

// ─── Averaged Ability Comparison (Top N) ─────────────────────────────

export function analyzeAbilitiesAgainstAverage(
  playerDamage: WCLDamageEntry[],
  topPlayersData: TopPlayerFullData[]
): AbilityShare[] {
  const N = topPlayersData.length;
  const playerTotal = playerDamage.reduce((s, d) => s + d.total, 0);

  // For each top player, compute damage shares, then average
  const shareAggregates = new Map<number, { name: string; icon: string; totalShare: number; totalDmg: number }>();
  for (const tp of topPlayersData) {
    const tpTotal = tp.throughputEntries.reduce((s, d) => s + d.total, 0);
    if (tpTotal <= 0) continue;
    for (const d of tp.throughputEntries) {
      const share = (d.total / tpTotal) * 100;
      const existing = shareAggregates.get(d.guid);
      if (existing) {
        existing.totalShare += share;
        existing.totalDmg += d.total;
      } else {
        shareAggregates.set(d.guid, { name: d.name, icon: d.abilityIcon, totalShare: share, totalDmg: d.total });
      }
    }
  }

  const abilities: AbilityShare[] = [];
  const seen = new Set<number>();

  for (const pd of playerDamage) {
    seen.add(pd.guid);
    if (isJunkSpell(pd)) continue;
    const agg = shareAggregates.get(pd.guid);
    const avgTopShare = agg && N > 0 ? agg.totalShare / N : 0;

    abilities.push({
      name: pd.name,
      guid: pd.guid,
      icon: pd.abilityIcon,
      playerShare: playerTotal > 0 ? Math.round((pd.total / playerTotal) * 1000) / 10 : 0,
      topShare: Math.round(avgTopShare * 10) / 10,
      playerTotal: pd.total,
      topTotal: agg && N > 0 ? Math.round(agg.totalDmg / N) : 0,
    });
  }

  // Build a set of spell GUIDs that top players actually *cast* (not just proc damage)
  const topPlayerCastGuids = new Set<number>();
  for (const tp of topPlayersData) {
    for (const c of tp.castEntries) {
      topPlayerCastGuids.add(c.guid);
    }
  }

  // Add abilities top players use but player doesn't
  // Only include if avg share > 1% AND at least one top player actually cast it
  for (const [guid, agg] of shareAggregates) {
    if (!seen.has(guid)) {
      const avgShare = N > 0 ? agg.totalShare / N : 0;
      if (avgShare > 1 && topPlayerCastGuids.has(guid) && !isJunkSpell({ guid, name: agg.name })) {
        abilities.push({
          name: agg.name,
          guid,
          icon: agg.icon,
          playerShare: 0,
          topShare: Math.round(avgShare * 10) / 10,
          playerTotal: 0,
          topTotal: N > 0 ? Math.round(agg.totalDmg / N) : 0,
        });
      }
    }
  }

  abilities.sort((a, b) => b.playerShare - a.playerShare || b.topShare - a.topShare);
  return abilities.slice(0, 15);
}

// ─── Talent Consensus (Feature 2) ───────────────────────────────────

/**
 * How common each talent is among top players. Only where individual talents
 * are known: games that log points per tree have no talents to list.
 */
export function analyzeTalentConsensus(
  gameVersion: GameVersionId,
  playerInfo: WCLCombatantInfoEvent | undefined,
  playerTalents: WCLTalent[],
  topPlayersData: TopPlayerFullData[],
  rankings: WCLRanking[]
): TalentConsensusAnalysis {
  const { talentFormat } = getGameVersion(gameVersion);

  let playerIds = new Set<number>();
  let builds: Array<Array<{ id: number; name: string }>> = [];
  if (talentFormat === "picks") {
    playerIds = new Set(playerTalents.map((t) => t.guid));
    builds = rankings.map((r) => (r.talents ?? []).filter((t) => t.id > 0));
  } else if (talentFormat === "ranked") {
    playerIds = new Set(rankedTalents(gameVersion, playerInfo).map((t) => t.id));
    builds = topPlayersData.map((top) => rankedTalents(gameVersion, top.combatantInfo));
  }
  builds = builds.filter((build) => build.length > 0);

  const sampleSize = builds.length;
  if (sampleSize === 0 || playerIds.size === 0) return { talents: [], sampleSize: 0, matchPercentage: 100 };

  const usage = new Map<number, { name: string; count: number }>();
  for (const build of builds) {
    for (const talent of build) {
      const existing = usage.get(talent.id);
      if (existing) existing.count++;
      else usage.set(talent.id, { name: talent.name, count: 1 });
    }
  }

  const talents: TalentConsensusEntry[] = [...usage].map(([id, { name, count }]) => ({
    name,
    id,
    percentage: Math.round((count / sampleSize) * 100),
    playerHasTalent: playerIds.has(id),
  }));

  // Missing consensus talents first, then by how common they are
  const isMissing = (t: TalentConsensusEntry) => t.percentage >= 50 && !t.playerHasTalent;
  talents.sort((a, b) => Number(isMissing(b)) - Number(isMissing(a)) || b.percentage - a.percentage);

  const consensus = talents.filter((t) => t.percentage >= 50);
  const matched = consensus.filter((t) => t.playerHasTalent).length;

  return {
    talents,
    sampleSize,
    matchPercentage: consensus.length > 0 ? Math.round((matched / consensus.length) * 100) : 100,
  };
}

// ─── Top enchants ────────────────────────────────────────────────────

interface EnchantedGear {
  id: number;
  slot?: number;
  permanentEnchant?: number | string;
}

/**
 * What the top players enchant each slot with. Counted over everyone in the
 * rankings when their gear lists enchants, or else over the few top players
 * whose pull was fetched, whose gear always does. Enchants are grouped by name,
 * because the same one can have an id per rank or profession.
 */
export function analyzeTopEnchants(
  gameVersion: GameVersionId,
  playerGear: WCLGearItem[],
  rankings: WCLRanking[],
  topPlayersData: TopPlayerFullData[]
): TopEnchantsAnalysis {
  const { enchantNames } = getGameData(gameVersion);
  const enchantId = (item: EnchantedGear | undefined) => Number(item?.permanentEnchant) || 0;
  const enchanted = (sets: Array<EnchantedGear[] | undefined>) => {
    const worn = sets.map((gear) => wornItems(gear)).filter((items) => items.length > 0);
    return worn.some((items) => items.some(({ item }) => enchantId(item) > 0)) ? worn : [];
  };

  const ranked = enchanted(rankings.map((r) => r.gear));
  const sample = ranked.length > 0 ? ranked : enchanted(topPlayersData.map((top) => top.combatantInfo?.gear));

  const counts = new Map<number, Map<string, number>>();
  for (const items of sample) {
    for (const { slot, item } of items) {
      const name = enchantNames.get(enchantId(item));
      if (!name) continue;
      const bySlot = counts.get(slot) ?? new Map<string, number>();
      counts.set(slot, bySlot.set(name, (bySlot.get(name) ?? 0) + 1));
    }
  }

  const playerEnchants = new Map(
    wornItems(playerGear).map(({ slot, item }) => [slot, enchantNames.get(enchantId(item))]),
  );
  return {
    sampleSize: sample.length,
    slots: [...counts]
      .sort(([a], [b]) => a - b)
      .map(([slot, names]) => ({
        slot,
        enchants: [...names]
          .map(([name, count]) => ({ name, count, isPlayers: playerEnchants.get(slot) === name }))
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
          .slice(0, 5),
      })),
  };
}

// ─── Gear Popularity (Feature 3) ────────────────────────────────────

export function analyzeGearPopularity(
  playerGear: WCLGearItem[],
  rankings: WCLRanking[]
): GearPopularityAnalysis {
  const withGear = rankings.filter((r) => r.gear && r.gear.length > 0);
  if (withGear.length === 0) {
    return { slots: [], sampleSize: 0, popularMatchCount: 0, totalSlots: 0 };
  }

  const sampleSize = withGear.length;
  const playerGearBySlot = new Map(wornItems(playerGear).map(({ slot, item }) => [slot, item]));

  const slots: GearSlotPopularity[] = [];
  let popularMatchCount = 0;
  let totalSlots = 0;

  for (const [slotId, slotName] of Object.entries(GEAR_SLOTS)) {
    const slot = parseInt(slotId);
    if (slot === 3 || slot === 18) continue; // Skip Shirt & Tabard

    // Count item frequency for this slot
    const itemCounts = new Map<number, { name: string; icon: string; quality: string; count: number }>();
    for (const r of withGear) {
      const item = r.gear![slot];
      if (!item || item.id <= 0) continue;
      const existing = itemCounts.get(item.id);
      if (existing) {
        existing.count++;
      } else {
        itemCounts.set(item.id, { name: item.name, icon: item.icon, quality: item.quality, count: 1 });
      }
    }

    if (itemCounts.size === 0) continue;

    const items: GearPopularityItem[] = Array.from(itemCounts.entries())
      .map(([id, data]) => ({
        id,
        name: data.name,
        icon: data.icon,
        quality: data.quality,
        count: data.count,
        percentage: Math.round((data.count / sampleSize) * 100),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const playerItem = playerGearBySlot.get(slot);
    const mostPopularId = items[0]?.id;
    const playerUsesPopular = playerItem ? playerItem.id === mostPopularId : false;

    totalSlots++;
    if (playerUsesPopular) popularMatchCount++;

    slots.push({
      slot,
      slotName,
      playerItemId: playerItem?.id ?? null,
      playerItemName: playerItem?.name ?? null,
      playerUsesPopular,
      items,
      totalPlayers: sampleSize,
    });
  }

  return { slots, sampleSize, popularMatchCount, totalSlots };
}

// ─── Ability Priority Map (Feature 4) ───────────────────────────────

export function analyzeAbilityPriority(
  playerDamage: WCLDamageEntry[],
  topPlayersData: TopPlayerFullData[]
): AbilityPriorityEntry[] {
  if (topPlayersData.length === 0) return [];

  const playerTotal = playerDamage.reduce((s, d) => s + d.total, 0);
  const N = topPlayersData.length;

  // Build a set of spell GUIDs that top players actually *cast*
  const topPlayerCastGuids = new Set<number>();
  for (const tp of topPlayersData) {
    for (const c of tp.castEntries) {
      topPlayerCastGuids.add(c.guid);
    }
  }

  // Collect damage share % per ability per top player
  const abilityShares = new Map<number, { name: string; icon: string; shares: number[] }>();
  for (const tp of topPlayersData) {
    const tpTotal = tp.throughputEntries.reduce((s, d) => s + d.total, 0);
    if (tpTotal <= 0) continue;
    for (const d of tp.throughputEntries) {
      const share = (d.total / tpTotal) * 100;
      const existing = abilityShares.get(d.guid);
      if (existing) {
        existing.shares.push(share);
      } else {
        abilityShares.set(d.guid, { name: d.name, icon: d.abilityIcon, shares: [share] });
      }
    }
  }

  // Player shares
  const playerShareMap = new Map<number, number>();
  for (const d of playerDamage) {
    playerShareMap.set(d.guid, playerTotal > 0 ? (d.total / playerTotal) * 100 : 0);
  }

  const entries: AbilityPriorityEntry[] = [];
  for (const [guid, agg] of abilityShares) {
    // Skip legacy/garbage spells
    if (isJunkSpell({ guid, name: agg.name })) continue;

    // Pad missing values with 0 for players that didn't use this ability
    while (agg.shares.length < N) agg.shares.push(0);
    const avg = N > 0 ? agg.shares.reduce((a, b) => a + b, 0) / N : 0;
    const min = Math.min(...agg.shares);
    const max = Math.max(...agg.shares);
    const playerShare = playerShareMap.get(guid) ?? 0;

    // Filter out noise — also skip abilities nobody actually cast (proc-only damage)
    if (avg < 0.5 && playerShare < 0.5) continue;
    if (playerShare === 0 && !topPlayerCastGuids.has(guid)) continue;

    entries.push({
      name: agg.name,
      guid,
      icon: agg.icon,
      playerShare: Math.round(playerShare * 10) / 10,
      avgTopShare: Math.round(avg * 10) / 10,
      minTopShare: Math.round(min * 10) / 10,
      maxTopShare: Math.round(max * 10) / 10,
      shareDeviation: Math.round((playerShare - avg) * 10) / 10,
      rank: 0, // filled below
      playerRank: 0,
    });
  }

  // Also include player abilities not in top players
  for (const d of playerDamage) {
    if (!abilityShares.has(d.guid)) {
      const playerShare = playerTotal > 0 ? (d.total / playerTotal) * 100 : 0;
      if (playerShare < 0.5) continue;
      entries.push({
        name: d.name,
        guid: d.guid,
        icon: d.abilityIcon,
        playerShare: Math.round(playerShare * 10) / 10,
        avgTopShare: 0,
        minTopShare: 0,
        maxTopShare: 0,
        shareDeviation: Math.round(playerShare * 10) / 10,
        rank: 0,
        playerRank: 0,
      });
    }
  }

  // Assign ranks
  entries.sort((a, b) => b.avgTopShare - a.avgTopShare);
  entries.forEach((e, i) => { e.rank = i + 1; });

  const byPlayerShare = [...entries].sort((a, b) => b.playerShare - a.playerShare);
  byPlayerShare.forEach((e, i) => { e.playerRank = i + 1; });

  // Sort by avgTopShare desc for final output
  entries.sort((a, b) => b.avgTopShare - a.avgTopShare || b.playerShare - a.playerShare);
  return entries.slice(0, 15);
}

// ─── Metric Percentiles (Feature 5) ─────────────────────────────────

const METRIC_WEIGHTS = { activeTime: 3, consumables: 2, talents: 2, enchants: 1, gearMeta: 1 };

/**
 * Score the parts of a performance a raider controls. A part the log says
 * nothing about is left out along with its weight, rather than scored with a
 * made-up middle value.
 */
export function analyzeMetricPercentiles(params: {
  gameVersion: GameVersionId;
  casts: CastAnalysis;
  gear: GearAnalysis;
  consumables: ConsumableStatus;
  talents: TalentAnalysis;
  gearPopularity: GearPopularityAnalysis;
}): MetricPercentileAnalysis {
  const { gameVersion, casts, gear, consumables, talents, gearPopularity } = params;

  const metrics: MetricPercentile[] = [];
  const add = (
    metric: keyof typeof METRIC_WEIGHTS,
    label: string,
    percentile: number,
    playerValue: number,
    topAvgValue: number,
    description: string
  ) =>
    metrics.push({
      metric,
      label,
      percentile,
      playerValue,
      topAvgValue,
      grade: getPerformanceGrade(percentile),
      description,
    });

  if (casts.topActiveTime > 0) {
    const pct = Math.min(Math.round((casts.playerActiveTime / casts.topActiveTime) * 100), 100);
    add(
      "activeTime",
      "Active Time (CPM)",
      pct,
      Math.round(casts.playerActiveTime * 10) / 10,
      Math.round(casts.topActiveTime * 10) / 10,
      pct >= 90 ? "Hardly any gaps" : pct >= 70 ? "Small gaps between casts" : "Long gaps between casts"
    );
  }

  const { enchantableSlots } = getGameVersion(gameVersion);
  const enchantable = gear.slots.filter((s) => enchantableSlots.has(s.slot) && s.playerItem).length;
  if (enchantable > 0) {
    const enchanted = enchantable - gear.missingEnchants;
    const pct = Math.round((enchanted / enchantable) * 100);
    add(
      "enchants",
      "Enchant Coverage",
      pct,
      enchanted,
      enchantable,
      pct >= 100
        ? "All slots enchanted"
        : `${gear.missingEnchants} enchant${gear.missingEnchants > 1 ? "s" : ""} missing`
    );
  }

  const expected = [consumables.flask, consumables.food, consumables.weaponEnhancement].filter(
    (present) => present !== null
  );
  const active = expected.filter(Boolean).length;
  const missing = expected.length - active;
  add(
    "consumables",
    "Consumables",
    Math.round((active / expected.length) * 100),
    active,
    expected.length,
    missing === 0 ? "All consumables active" : `${missing} consumable${missing > 1 ? "s" : ""} missing`
  );

  if (talents.matchPercentage !== null && talents.topPlayer) {
    const pct = talents.matchPercentage;
    add(
      "talents",
      "Talent Build",
      pct,
      pct,
      100,
      pct >= 90
        ? "Build matches a top player"
        : pct >= 70
          ? "A few points off the closest top build"
          : "Far from every top build"
    );
  }

  if (gearPopularity.totalSlots > 0) {
    const pct = Math.round((gearPopularity.popularMatchCount / gearPopularity.totalSlots) * 100);
    add(
      "gearMeta",
      "Gear Meta",
      pct,
      gearPopularity.popularMatchCount,
      gearPopularity.totalSlots,
      pct >= 75 ? "Mostly popular items" : pct >= 50 ? "Some unpopular items" : "Mostly unpopular items"
    );
  }

  const weightOf = (m: MetricPercentile) => METRIC_WEIGHTS[m.metric as keyof typeof METRIC_WEIGHTS];
  const totalWeight = metrics.reduce((sum, m) => sum + weightOf(m), 0);
  const overallScore = Math.round(
    metrics.reduce((sum, m) => sum + m.percentile * weightOf(m), 0) / totalWeight
  );

  return {
    metrics,
    overallScore,
    overallGrade: getPerformanceGrade(overallScore),
  };
}

// ─── Build Full Analysis Result ──────────────────────────────────────

export function buildAnalysisResult(params: {
  gameVersion: GameVersionId;
  playerName: string;
  playerClass: string;
  playerSpec: string;
  playerRole?: "dps" | "healer";
  encounterName: string;
  fightDuration: number;
  playerTotalDamage: number;
  /** Warcraft Logs' percentile for this parse, when it is ranked. */
  rankPercent: number | null;
  playerInfo: WCLCombatantInfoEvent | undefined;
  playerGear: WCLGearItem[];
  playerTalents: WCLTalent[];
  playerDamageTable: WCLDamageEntry[];
  playerBuffTable: WCLBuffEntry[];
  playerCastTable: WCLCastEntry[];
  topPlayersData: TopPlayerFullData[];
  rankings: WCLRanking[];
  /** Healer-only: effective HPS, overheal percent and uptime vs top healers (D-08). */
  healerComparison?: HealerComparison;
}): AnalysisResult {
  const { gameVersion, playerInfo, topPlayersData, rankings, fightDuration } = params;
  const role = params.playerRole ?? "dps";
  const topRanking = topPlayersData[0]?.ranking ?? rankings[0];

  const dps = analyzeDps(params.playerTotalDamage, fightDuration, rankings, params.rankPercent);
  const gear = analyzeGear(gameVersion, params.playerGear, topRanking?.gear ?? []);
  const talents = analyzeTalents({
    gameVersion,
    playerClass: params.playerClass,
    playerSpec: params.playerSpec,
    playerInfo,
    playerTalents: params.playerTalents,
    topPlayersData,
  });
  const casts = analyzeCastsAgainstAverage(params.playerCastTable, topPlayersData, fightDuration);

  const buffIds = pullAuraIds(playerInfo);
  for (const buff of params.playerBuffTable) buffIds.add(buff.guid);
  const consumables = consumableStatus(gameVersion, buffIds, params.playerGear);
  const gearPopularity = analyzeGearPopularity(params.playerGear, rankings);

  return {
    gameVersion,
    playerName: params.playerName,
    playerClass: params.playerClass,
    playerSpec: params.playerSpec,
    playerRole: role,
    encounterName: params.encounterName,
    fightDuration,
    dps,
    gear,
    talents,
    buffs: analyzeBuffsAgainstAverage(gameVersion, params.playerBuffTable, topPlayersData, fightDuration),
    casts,
    abilities: analyzeAbilitiesAgainstAverage(params.playerDamageTable, topPlayersData),
    suggestions: generateSuggestions(gameVersion, dps, gear, consumables, casts, role, params.healerComparison),
    consumables,
    topPlayerName: topRanking?.name ?? "N/A",
    topPlayerNames: topPlayersData.map((tp) => tp.name),
    topPlayersCount: topPlayersData.length,
    talentConsensus: analyzeTalentConsensus(
      gameVersion,
      playerInfo,
      params.playerTalents,
      topPlayersData,
      rankings
    ),
    gearPopularity,
    topEnchants: analyzeTopEnchants(gameVersion, params.playerGear, rankings, topPlayersData),
    abilityPriority: analyzeAbilityPriority(params.playerDamageTable, topPlayersData),
    metricPercentiles: analyzeMetricPercentiles({
      gameVersion,
      casts,
      gear,
      consumables,
      talents,
      gearPopularity,
    }),
    healer: role === "healer" ? params.healerComparison : undefined,
  };
}
