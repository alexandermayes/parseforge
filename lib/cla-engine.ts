import type {
  CLAResult,
  CLAPlayerResult,
  CLAConsumableRow,
  CLAConsumableDetail,
  CLAGearIssue,
  CLAGearSlot,
  CLAFightMeta,
  CLAClassBuff,
} from "./cla-types";
import type {
  RaidRole,
  WCLPlayerDetails,
  WCLCombatantInfoEvent,
  WCLBuffEntry,
  WCLGearItem,
} from "./wcl-types";
import { GEAR_SLOTS } from "./constants";
import { CLASS_BUFF_FAMILIES } from "./cla-constants";
import { pullAuraIds, temporaryWeaponEnchant, unspentTalents, wornItems } from "./combatant";
import { getGameData, type GameData } from "./game-data";
import { buildConsumableChecks } from "./consumable-check";
import { getGameVersion, toWowheadDomain, type GameVersionId } from "./game-versions";
import { parsePlayerSpec, playerRole } from "./wcl-helpers";

// ─── Input types ────────────────────────────────────────────────────

export interface CLAEngineInput {
  gameVersion: GameVersionId;
  playerDetails: WCLPlayerDetails[];
  fights: CLAFightMeta[];
  /** buffData[fightId][sourceId] = WCLBuffEntry[] */
  buffData: Record<number, Record<number, WCLBuffEntry[]>>;
  /** combatantData[fightId] = WCLCombatantInfoEvent[] */
  combatantData: Record<number, WCLCombatantInfoEvent[]>;
}

// ─── Consumable analysis ────────────────────────────────────────────

function emptyDetail(): CLAConsumableDetail {
  return {
    present: false,
    uptimePercent: 0,
    spellId: 0,
    spellName: "",
    isSuboptimal: false,
    suboptimalReason: "",
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Every buff from `ids` the player had, longest uptime first. */
function findBuffs(
  data: GameData,
  buffs: WCLBuffEntry[],
  ids: ReadonlySet<number>,
  fightDuration: number,
): CLAConsumableDetail[] {
  return buffs
    .filter((buff) => ids.has(buff.guid))
    .map((buff) => {
      const info = data.consumables.get(buff.guid);
      return {
        present: true,
        uptimePercent:
          fightDuration > 0 ? round1(Math.min(100, (buff.totalUptime / fightDuration) * 100)) : 0,
        spellId: buff.guid,
        spellName: info?.name ?? buff.name,
        isSuboptimal: info?.isSuboptimal ?? false,
        suboptimalReason: info?.betterAlternative ? `Use ${info.betterAlternative} instead` : "",
      };
    })
    .sort((a, b) => b.uptimePercent - a.uptimePercent);
}

export function analyzeConsumables(
  gameVersion: GameVersionId,
  buffs: WCLBuffEntry[],
  fightDuration: number,
  gear?: WCLCombatantInfoEvent["gear"],
): CLAConsumableRow {
  const { splitsElixirs, hasWeaponEnhancements } = getGameVersion(gameVersion);
  const data = getGameData(gameVersion);
  const ids = data.consumableIds;
  const find = (wanted: ReadonlySet<number>) => findBuffs(data, buffs, wanted, fightDuration);
  const best = (wanted: ReadonlySet<number>) => find(wanted)[0] ?? emptyDetail();

  const flask = best(ids.flask);
  const battleElixir = splitsElixirs ? best(ids.battle_elixir) : emptyDetail();
  const guardianElixir = splitsElixirs ? best(ids.guardian_elixir) : emptyDetail();
  const elixirs = splitsElixirs
    ? []
    : find(new Set([...ids.elixir, ...ids.battle_elixir, ...ids.guardian_elixir]));
  const food = best(ids.food);

  let weaponEnhancement = hasWeaponEnhancements ? best(ids.weapon_enhancement) : emptyDetail();
  // Oils, stones and poisons are enchants on the weapon, so they usually show
  // up on the gear rather than in the buffs table.
  const temporaryEnchant = temporaryWeaponEnchant(gear);
  if (hasWeaponEnhancements && !weaponEnhancement.present && temporaryEnchant) {
    weaponEnhancement = {
      ...emptyDetail(),
      present: true,
      uptimePercent: 100,
      spellName:
        data.temporaryEnchantNames.get(temporaryEnchant) ?? "Weapon Enhancement (detected on gear)",
    };
  }

  // Average over what this player should have had: a flask, or the elixirs that
  // replace one, plus food and (where the game has them) a weapon buff.
  const expected = [food];
  if (hasWeaponEnhancements) expected.push(weaponEnhancement);
  if (flask.present) expected.push(flask);
  else if (splitsElixirs) expected.push(battleElixir, guardianElixir);
  else expected.push(elixirs[0] ?? emptyDetail());

  return {
    flask,
    battleElixir,
    guardianElixir,
    elixirs,
    food,
    weaponEnhancement,
    scrolls: find(ids.scroll),
    averageUptime: round1(expected.reduce((sum, c) => sum + c.uptimePercent, 0) / expected.length),
  };
}

// ─── Gear issue detection ───────────────────────────────────────────

/** Item names live in playerDetails' gear, everything else in the CombatantInfo event. */
function detailGearById(detailsGear?: WCLGearItem[]): Map<number, WCLGearItem> {
  return new Map((detailsGear ?? []).filter((item) => item?.id > 0).map((item) => [item.id, item]));
}

const SEVERITY_ORDER: Record<string, number> = { error: 0, warning: 1, info: 2 };

// Warcraft Logs lists non-gem entries with small ids among an item's gems.
const MIN_GEM_ITEM_ID = 20000;

const ROLE_WORDS: Record<RaidRole, string> = {
  Tank: "tank",
  Healer: "healer",
  Caster: "caster",
  Physical: "physical DPS",
};

export function analyzeGearIssues(
  gameVersion: GameVersionId,
  combatantInfo: WCLCombatantInfoEvent | undefined,
  role: RaidRole,
  detailsGear?: WCLGearItem[],
): CLAGearIssue[] {
  const { enchantableSlots, hasGems, hasWeaponEnhancements } = getGameVersion(gameVersion);
  const { gemStats } = getGameData(gameVersion);
  const details = detailGearById(detailsGear);
  const worn = wornItems(combatantInfo?.gear);

  const levels = worn.map(({ item }) => item.itemLevel ?? 0).filter((level) => level > 0);
  const avgIlvl = levels.length > 0 ? levels.reduce((a, b) => a + b, 0) / levels.length : 0;

  const issues: CLAGearIssue[] = [];
  for (const { slot, slotName, item } of worn) {
    const report = (
      issueType: CLAGearIssue["issueType"],
      severity: CLAGearIssue["severity"],
      description: string,
    ) =>
      issues.push({
        slotIndex: slot,
        slotName,
        itemId: item.id,
        itemName: details.get(item.id)?.name ?? `Item #${item.id}`,
        issueType,
        severity,
        description,
      });

    if (enchantableSlots.has(slot) && !item.permanentEnchant) {
      report("missing_enchant", "error", "No enchant");
    }

    if (hasGems && item.gems) {
      const empty = item.gems.filter((gem) => gem.id < MIN_GEM_ITEM_ID).length;
      if (empty > 0) {
        report("empty_socket", "warning", `${empty} empty gem ${empty === 1 ? "socket" : "sockets"}`);
      }
      for (const gem of item.gems) {
        const info = gemStats.get(gem.id);
        if (!info?.badForRoles.includes(role)) continue;
        report(
          "wrong_gem_type",
          "warning",
          `${info.name} is a ${info.statType.replace(/_/g, " ")} gem, wrong for a ${ROLE_WORDS[role]}`,
        );
      }
    }

    if (hasWeaponEnhancements && GEAR_SLOTS[slot] === "Main Hand" && !item.temporaryEnchant) {
      report("missing_weapon_enhancement", "info", "No oil, stone or poison");
    }

    const ilvl = item.itemLevel ?? 0;
    if (avgIlvl > 0 && ilvl > 0 && avgIlvl - ilvl >= 15) {
      report(
        "low_ilvl",
        "info",
        `ilvl ${ilvl}, ${Math.round(avgIlvl - ilvl)} below their average`,
      );
    }
  }

  return issues.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}

// ─── Gear snapshot ──────────────────────────────────────────────────

export function buildGearSnapshot(
  gameVersion: GameVersionId,
  combatantInfo: WCLCombatantInfoEvent | undefined,
  detailsGear?: WCLGearItem[],
): CLAGearSlot[] {
  const { enchantNames, gemNames } = getGameData(gameVersion);
  const details = detailGearById(detailsGear);

  return wornItems(combatantInfo?.gear).map(({ slot, slotName, item }) => {
    const detail = details.get(item.id);
    return {
      slotIndex: slot,
      slotName,
      itemId: item.id,
      itemName: detail?.name ?? `Item #${item.id}`,
      itemLevel: item.itemLevel ?? 0,
      enchantId: item.permanentEnchant ?? 0,
      enchantName:
        detail?.permanentEnchantName ||
        (item.permanentEnchant && enchantNames.get(item.permanentEnchant)) ||
        "",
      gems: (item.gems ?? [])
        .filter((gem) => gem.id >= MIN_GEM_ITEM_ID)
        .map((gem) => {
          const detailGem = detail?.gems?.find((d) => d.id === gem.id);
          return {
            id: gem.id,
            itemLevel: detailGem?.itemLevel ?? gem.itemLevel,
            name: detailGem?.name ?? gemNames.get(gem.id),
          };
        }),
      wowheadUrl: `https://www.wowhead.com/${toWowheadDomain(gameVersion)}/item=${item.id}`,
    };
  });
}

// ─── Class buff analysis ────────────────────────────────────────────

const NOT_RECORDED_REASON = "Not in the log. WoW Forever logs often leave out buffs cast before the pull.";

/**
 * Which raid buffs a player had across the pulls they were in. `pulls` holds
 * one set of buff ids per pull; a pull with no buffs recorded at all is
 * ignored, since it says nothing either way.
 */
export function analyzeClassBuffs(
  gameVersion: GameVersionId,
  role: RaidRole,
  pulls: ReadonlySet<number>[],
): CLAClassBuff[] {
  const { recordsPrePullBuffs } = getGameVersion(gameVersion);
  const recorded = pulls.filter((ids) => ids.size > 0);
  if (recorded.length === 0) return [];

  const results: CLAClassBuff[] = [];
  for (const family of CLASS_BUFF_FAMILIES) {
    if (family.versions && !family.versions.includes(gameVersion)) continue;

    const found = recorded.map((ids) => [...family.spellIds].find((id) => ids.has(id)));
    const spellId = found.find((id) => id !== undefined) ?? 0;
    const missingPulls = found.filter((id) => id === undefined).length;
    const base = {
      buffFamily: family.name,
      present: spellId > 0,
      spellId,
      spellName: family.name,
      reason: "",
    };

    if (spellId > 0 && family.isWarningFor?.includes(role)) {
      results.push({
        ...base,
        severity: "warning",
        reason: family.warningReason ?? `${family.name} is wrong for a ${ROLE_WORDS[role]}`,
      });
    } else if (family.expectedRoles.includes(role)) {
      if (missingPulls === 0) {
        results.push({ ...base, severity: "ok" });
      } else if (!recordsPrePullBuffs && !family.castInCombat) {
        results.push({ ...base, severity: "unknown", reason: NOT_RECORDED_REASON });
      } else {
        results.push({
          ...base,
          severity: "missing",
          reason:
            spellId > 0 ? `Missing on ${missingPulls} of ${recorded.length} pulls` : "",
        });
      }
    }
  }
  return results;
}

// ─── Main orchestrator ──────────────────────────────────────────────

export function buildCLAResult(input: CLAEngineInput): CLAResult {
  const { gameVersion, playerDetails, fights, buffData, combatantData } = input;

  // Each pull is judged on what the player had on that pull. A pull with
  // neither gear nor buffs recorded for them is one they sat out.
  const raid = playerDetails.map((player) => ({
    player,
    role: playerRole(player),
    attended: fights
      .map((fight) => ({
        fight,
        info: combatantData[fight.id]?.find((event) => event.sourceID === player.id),
        buffs: buffData[fight.id]?.[player.id] ?? [],
      }))
      .filter(({ info, buffs }) => info || buffs.length > 0),
  }));
  // All at once, because what one raider could have used is what the others did.
  const consumableChecks = buildConsumableChecks(
    gameVersion,
    raid.map(({ player, role, attended }) => ({
      className: player.type,
      spec: parsePlayerSpec(player),
      role,
      pulls: attended.map(({ fight, info, buffs }) => ({ fight, buffs, gear: info?.gear })),
    })),
  );

  const players: CLAPlayerResult[] = raid.map(({ player, role, attended }, i) => {
    const gearInfo = attended.find(({ info }) => info)?.info;
    const detailsGear = player.combatantInfo?.gear;

    return {
      sourceId: player.id,
      name: player.name,
      className: player.type,
      spec: parsePlayerSpec(player),
      role,
      fightData: attended.map(({ fight, info, buffs }) => ({
        fightId: fight.id,
        consumables: analyzeConsumables(gameVersion, buffs, fight.duration, info?.gear),
      })),
      consumableCheck: consumableChecks[i],
      gearIssues: analyzeGearIssues(gameVersion, gearInfo, role, detailsGear),
      gearSnapshot: buildGearSnapshot(gameVersion, gearInfo, detailsGear),
      classBuffs: analyzeClassBuffs(
        gameVersion,
        role,
        attended.map(({ info, buffs }) => {
          const ids = pullAuraIds(info);
          for (const buff of buffs) if (buff.totalUptime > 0) ids.add(buff.guid);
          return ids;
        }),
      ),
      talentIssue: unspentTalents(gameVersion, gearInfo),
    };
  });

  return { gameVersion, fights, players };
}
