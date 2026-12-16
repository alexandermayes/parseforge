"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import type { RaidOverviewResult, RaidPlayerMetrics, RaidRole, DeathDetail, RaidBuffCoverage, HealerMetrics } from "@/lib/wcl-types";
import { roleColor, roleColorAlpha, classColor, overhealColor, activityColor } from "@/lib/constants";
import { formatBossPercent, formatFightTime } from "@/lib/utils";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { computeAwards, MIN_AWARDS_FOR_CARD } from "@/lib/awards-engine";
import { buildAwardsShareUrl, buildAwardsOgPath } from "@/lib/share-links";
import posthog from "posthog-js";
import SortableTableHead from "./SortableTableHead";
import RoleBadge from "./RoleBadge";
import StatusMark from "./StatusMark";

type SortKey =
  | "name"
  | "role"
  | "throughput"
  | "deaths"
  | "avoidableDamage"
  | "activityPercent"
  | "flask"
  | "food"
  | "weaponEnhancement"
  | "missingEnchants"
  | "avgItemLevel";

type SortDir = "asc" | "desc";

const ROLE_SORT: Record<RaidRole, number> = {
  Tank: 0,
  Healer: 1,
  Caster: 2,
  Physical: 3,
};

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toLocaleString();
}

function deathColor(deaths: number): string {
  if (deaths === 0) return "text-status-good";
  if (deaths === 1) return "text-status-warn";
  return "text-status-bad";
}

function enchantColor(missing: number): string {
  if (missing === 0) return "text-status-good";
  if (missing <= 2) return "text-status-warn";
  return "text-status-bad";
}

export function RaidOverviewLoading() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="h-6 w-64 bg-muted rounded" />
      <div className="h-[400px] bg-muted/50 rounded-lg" />
    </div>
  );
}

interface RaidOverviewProps {
  data: RaidOverviewResult;
  onPlayerClick?: (sourceId: number) => void;
  reportCode: string;
  fight: { id: number; name: string; kill: boolean; bossPercentage: number } | null;
  openAwards?: boolean;
}

export default function RaidOverview({ data, onPlayerClick, reportCode, fight, openAwards }: RaidOverviewProps) {
  const [sortKey, setSortKey] = useState<SortKey>("role");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" || key === "role" ? "asc" : "desc");
    }
  };

  const sortedPlayers = useMemo(() => {
    const sorted = [...data.players];
    sorted.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "role":
          cmp = ROLE_SORT[a.role] - ROLE_SORT[b.role];
          if (cmp === 0) cmp = b.throughput - a.throughput;
          break;
        case "throughput":
          cmp = a.throughput - b.throughput;
          break;
        case "deaths":
          cmp = a.deaths - b.deaths;
          break;
        case "avoidableDamage":
          cmp = a.avoidableDamage - b.avoidableDamage;
          break;
        case "activityPercent":
          cmp = a.activityPercent - b.activityPercent;
          break;
        case "flask":
          cmp = (a.consumables.flask ? 1 : 0) - (b.consumables.flask ? 1 : 0);
          break;
        case "food":
          cmp = (a.consumables.food ? 1 : 0) - (b.consumables.food ? 1 : 0);
          break;
        case "weaponEnhancement":
          cmp =
            (a.consumables.weaponEnhancement ? 1 : 0) -
            (b.consumables.weaponEnhancement ? 1 : 0);
          break;
        case "missingEnchants":
          cmp = a.missingEnchants - b.missingEnchants;
          break;
        case "avgItemLevel":
          cmp = a.avgItemLevel - b.avgItemLevel;
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [data.players, sortKey, sortDir]);

  const durationStr = `${Math.floor(data.fightDuration / 60000)}:${String(
    Math.floor((data.fightDuration % 60000) / 1000)
  ).padStart(2, "0")}`;

  // Games without oils, stones or poisons have nothing to show in this column.
  const hasWeaponEnhancements = data.players.some((p) => p.consumables.weaponEnhancement !== null);

  const roleCounts = data.players.reduce(
    (acc, p) => {
      acc[p.role] = (acc[p.role] ?? 0) + 1;
      return acc;
    },
    {} as Record<RaidRole, number>
  );

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-heading-lg">{data.encounterName}</h2>
          <p className="text-caption">
            {data.players.length} players &middot; {durationStr}
          </p>
        </div>
        <div className="flex gap-2">
          {(["Tank", "Healer", "Caster", "Physical"] as RaidRole[]).map(
            (role) =>
              roleCounts[role] ? (
                <span
                  key={role}
                  className="text-xs px-2 py-1 rounded"
                  style={{
                    color: roleColor(role),
                    backgroundColor: roleColorAlpha(role, 15),
                  }}
                >
                  {roleCounts[role]} {role}
                  {roleCounts[role] > 1 ? "s" : ""}
                </span>
              ) : null
          )}
        </div>
      </div>

      {/* Raid Awards — first interactive element under the header so the
          Copy awards link button sits above the fold on a phone (D-13). */}
      <AwardsPanel data={data} reportCode={reportCode} fight={fight} openAwards={openAwards} />

      {/* Raid Buff Coverage */}
      {data.raidBuffCoverage && data.raidBuffCoverage.length > 0 && (
        <RaidBuffBar buffs={data.raidBuffCoverage} />
      )}

      {/* Death Timeline */}
      {data.deathTimeline && data.deathTimeline.length > 0 && (
        <DeathTimeline deaths={data.deathTimeline} fightDuration={data.fightDuration} />
      )}

      {/* Healer Metrics */}
      {data.healerMetrics && data.healerMetrics.length > 0 && (
        <HealerPanel healers={data.healerMetrics} />
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-lg glass">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-surface-2">
              <SortableTableHead
                label="Player"
                sortKey="name"
                currentSort={sortKey}
                currentDir={sortDir}
                onSort={handleSort}
                className="sticky left-0 bg-surface-2 z-10 min-w-[140px]"
              />
              <SortableTableHead label="Role" sortKey="role" currentSort={sortKey} currentDir={sortDir} onSort={handleSort} />
              <SortableTableHead label="DPS/HPS" sortKey="throughput" currentSort={sortKey} currentDir={sortDir} onSort={handleSort} align="right" />
              <SortableTableHead label="Deaths" sortKey="deaths" currentSort={sortKey} currentDir={sortDir} onSort={handleSort} align="center" />
              <SortableTableHead label="Dmg Taken" sortKey="avoidableDamage" currentSort={sortKey} currentDir={sortDir} onSort={handleSort} align="right" />
              <SortableTableHead label="Activity" sortKey="activityPercent" currentSort={sortKey} currentDir={sortDir} onSort={handleSort} align="right" />
              <SortableTableHead label="Flask" sortKey="flask" currentSort={sortKey} currentDir={sortDir} onSort={handleSort} align="center" />
              <SortableTableHead label="Food" sortKey="food" currentSort={sortKey} currentDir={sortDir} onSort={handleSort} align="center" />
              {hasWeaponEnhancements && (
                <SortableTableHead label="Wep Enh" sortKey="weaponEnhancement" currentSort={sortKey} currentDir={sortDir} onSort={handleSort} align="center" />
              )}
              <SortableTableHead label="Enchants" sortKey="missingEnchants" currentSort={sortKey} currentDir={sortDir} onSort={handleSort} align="center" />
              <SortableTableHead label="iLvl" sortKey="avgItemLevel" currentSort={sortKey} currentDir={sortDir} onSort={handleSort} align="right" />
            </tr>
          </thead>
          <tbody>
            {sortedPlayers.map((player: RaidPlayerMetrics) => (
              <PlayerRow
                key={player.sourceId}
                player={player}
                onPlayerClick={onPlayerClick}
                showWeaponEnhancement={hasWeaponEnhancements}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AwardsPanel({
  data,
  reportCode,
  fight,
  openAwards,
}: {
  data: RaidOverviewResult;
  reportCode: string;
  fight: { id: number; name: string; kill: boolean; bossPercentage: number } | null;
  openAwards?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasScrolledRef = useRef(false);

  // Same pure function app/og/route.tsx calls for the /og image — the panel
  // and the image can never disagree, and no extra network round trip is
  // made (D-06/D-08).
  const awardsResult = useMemo(
    () =>
      fight
        ? computeAwards(data, {
            name: fight.name,
            outcome: { kill: fight.kill, bossPercentage: fight.bossPercentage },
          })
        : null,
    [data, fight]
  );

  // Scroll into view exactly once on mount when arriving from an awards
  // permalink — never re-triggered by later prop changes.
  useEffect(() => {
    if (openAwards && containerRef.current && !hasScrolledRef.current) {
      containerRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
      hasScrolledRef.current = true;
    }
    // Intentionally runs once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!fight || !awardsResult || awardsResult.awards.length < MIN_AWARDS_FOR_CARD) {
    return null;
  }

  const handleCopyAwardsLink = () => {
    const url = buildAwardsShareUrl(window.location.origin, { reportCode, fightId: fight.id });
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      posthog.capture("share_action", {
        kind: "awards_link",
        report_code: reportCode,
        fight_id: fight.id,
        tab: "raid",
      });
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const ogPath = buildAwardsOgPath({ reportCode, fightId: fight.id });

  return (
    <div ref={containerRef} className="glass rounded-lg p-3 space-y-2" data-protected="awards-panel">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-heading-sm">Raid Awards</h3>
          <span className="text-xs text-muted-foreground">
            {fight.name} &middot; {fight.kill ? "Kill" : `Wipe (${formatBossPercent(fight.bossPercentage)})`}
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleCopyAwardsLink}
          className="gap-1.5 shrink-0"
          data-protected="share-awards"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4" /> Copied!
            </>
          ) : (
            <>
              <Link2 className="w-4 h-4" /> Copy awards link
            </>
          )}
        </Button>
      </div>

      <div className="space-y-1.5">
        {awardsResult.awards.map((award) => (
          <div key={award.id} className="flex items-center gap-3 text-sm">
            <span className="shrink-0">{award.icon}</span>
            <span className="font-medium shrink-0">{award.title}</span>
            <span className="flex-1 min-w-0 truncate">
              {award.winners.map((w, i) => (
                <span key={w.sourceId}>
                  {i > 0 && ", "}
                  <span style={{ color: classColor(w.className) }}>{w.name}</span>
                </span>
              ))}
              {award.extraWinnerCount > 0 && (
                <span className="text-muted-foreground"> +{award.extraWinnerCount}</span>
              )}
            </span>
            <span className="font-mono text-xs tabular-nums text-muted-foreground shrink-0">
              {award.stat}
            </span>
          </div>
        ))}
      </div>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ogPath}
        width={1200}
        height={630}
        alt={`Raid awards card for ${fight.name}`}
        loading="lazy"
        className="w-full h-auto rounded-md"
        data-protected="awards-preview"
      />
    </div>
  );
}

function HealerPanel({ healers }: { healers: HealerMetrics[] }) {
  if (healers.length === 0) return null;
  const topHps = healers[0]?.hps ?? 1;

  return (
    <div className="glass rounded-lg p-3 space-y-2">
      <h3 className="text-heading-sm">Healer Breakdown</h3>
      <div className="space-y-1.5">
        {healers.map((h) => {
          const playerColor = classColor(h.className);
          const barWidth = topHps > 0 ? (h.hps / topHps) * 100 : 0;
          return (
            <div key={h.sourceId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium text-sm w-28 shrink-0 truncate" style={{ color: playerColor }}>
                {h.name}
              </span>
              <span className="text-xs text-muted-foreground w-16 shrink-0">
                {h.spec}
              </span>
              <div className="flex-1 min-w-[160px] flex items-center gap-2">
                <div className="flex-1 h-3 bg-surface-2 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-status-good/60"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <span className="font-mono text-xs tabular-nums whitespace-nowrap text-right shrink-0">
                  {formatNumber(h.hps)} hps
                </span>
              </div>
              <span
                className={`font-mono text-xs tabular-nums w-12 text-right shrink-0 ${
                  h.totalHealing === 0 ? "text-muted-foreground" : overhealColor(h.overhealPercent)
                }`}
              >
                {h.totalHealing === 0 ? "—" : `${h.overhealPercent.toFixed(0)}% OH`}
              </span>
              <span className={`font-mono text-xs tabular-nums w-12 text-right shrink-0 ${activityColor(h.activityPercent)}`}>
                {h.activityPercent.toFixed(0)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RaidBuffBar({ buffs }: { buffs: RaidBuffCoverage[] }) {
  const missing = buffs.filter((b) => !b.available);
  const hasMissing = missing.length > 0;

  return (
    <div className="glass rounded-lg p-3">
      <div className="flex items-center gap-2 mb-2">
        <h3 className="text-heading-sm">Raid Buffs</h3>
        {hasMissing ? (
          <span className="text-xs font-medium px-1.5 py-0.5 rounded badge-warn">
            {missing.length} missing
          </span>
        ) : (
          <span className="text-xs font-medium px-1.5 py-0.5 rounded badge-good">
            All covered
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {buffs.map((buff) => (
          <div
            key={buff.buffName}
            className={`text-xs px-2 py-1 rounded flex items-center gap-1.5 ${
              buff.available
                ? "bg-status-good/10 text-status-good"
                : "bg-status-bad/10 text-status-bad"
            }`}
            title={buff.available ? `Provided by: ${buff.providers.join(", ")}` : `No ${buff.providedBy} in raid`}
          >
            <span>{buff.available ? "\u2713" : "\u2717"}</span>
            <span>{buff.buffName}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DeathTimeline({ deaths, fightDuration }: { deaths: DeathDetail[]; fightDuration: number }) {
  const [expanded, setExpanded] = useState(false);
  const displayed = expanded ? deaths : deaths.slice(0, 5);
  const firstDeath = deaths[0];

  return (
    <div className="glass rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-heading-sm">
          Death Log
          <span className="text-muted-foreground font-normal ml-2">
            {deaths.length} death{deaths.length !== 1 ? "s" : ""}
            {firstDeath && ` \u00b7 first at ${formatFightTime(firstDeath.fightTimeMs)}`}
          </span>
        </h3>
      </div>

      {/* Timeline bar */}
      <div className="relative h-2 bg-surface-2 rounded-full overflow-hidden">
        {deaths.map((d, i) => {
          const pct = fightDuration > 0 ? (d.fightTimeMs / fightDuration) * 100 : 0;
          return (
            <div
              key={`${d.sourceId}-${i}`}
              className="absolute top-0 h-full w-1 rounded-full bg-status-bad"
              style={{ left: `${Math.min(100, Math.max(0, pct))}%` }}
              title={`${d.playerName} at ${formatFightTime(d.fightTimeMs)}`}
            />
          );
        })}
      </div>

      {/* Death entries */}
      <div className="space-y-0.5">
        {displayed.map((d, i) => {
          const playerColor = classColor(d.playerClass);
          return (
            <div key={`${d.sourceId}-${i}`} className="flex items-center gap-3 text-sm py-0.5">
              <span className="font-mono text-xs text-muted-foreground w-10 shrink-0 text-right">
                {formatFightTime(d.fightTimeMs)}
              </span>
              <span className="font-medium" style={{ color: playerColor }}>
                {d.playerName}
              </span>
              {i === 0 && (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded badge-bad">
                  FIRST
                </span>
              )}
            </div>
          );
        })}
      </div>

      {deaths.length > 5 && (
        <button
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {expanded ? "Show less" : `Show all ${deaths.length} deaths`}
        </button>
      )}
    </div>
  );
}

function PlayerRow({
  player,
  onPlayerClick,
  showWeaponEnhancement,
}: {
  player: RaidPlayerMetrics;
  onPlayerClick?: (sourceId: number) => void;
  showWeaponEnhancement: boolean;
}) {
  const playerColor = classColor(player.className);
  const isHealer = player.role === "Healer";

  return (
    <tr className="border-t border-border/50 hover:bg-surface-3 transition-interactive">
      {/* Player name */}
      <td className="px-3 py-2 sticky left-0 bg-surface-0 z-10">
        {onPlayerClick ? (
          <button
            onClick={() => onPlayerClick(player.sourceId)}
            className="font-medium hover:underline cursor-pointer"
            style={{ color: playerColor }}
          >
            {player.name}
          </button>
        ) : (
          <span className="font-medium" style={{ color: playerColor }}>
            {player.name}
          </span>
        )}
        <span className="text-xs text-muted-foreground ml-1">
          {player.spec}
        </span>
      </td>

      {/* Role */}
      <td className="px-3 py-2">
        <RoleBadge role={player.role} />
      </td>

      {/* Throughput */}
      <td className="px-3 py-2 font-mono text-right tabular-nums">
        {formatNumber(player.throughput)}
        <span className="text-xs text-muted-foreground ml-0.5">
          {isHealer ? "hps" : "dps"}
        </span>
      </td>

      {/* Deaths */}
      <td
        className={`px-3 py-2 text-center font-mono tabular-nums ${deathColor(player.deaths)}`}
      >
        {player.deaths}
      </td>

      {/* Damage Taken */}
      <td className="px-3 py-2 font-mono text-right tabular-nums">
        {formatNumber(player.avoidableDamage)}
      </td>

      {/* Activity */}
      <td
        className={`px-3 py-2 text-right font-mono tabular-nums ${activityColor(player.activityPercent)}`}
      >
        {player.activityPercent.toFixed(1)}%
      </td>

      {/* Flask */}
      <td className="px-3 py-2 text-center">
        <StatusMark value={player.consumables.flask} label="Flask" />
      </td>

      {/* Food */}
      <td className="px-3 py-2 text-center">
        <StatusMark value={player.consumables.food} label="Food" />
      </td>

      {/* Weapon Enhancement */}
      {showWeaponEnhancement && (
        <td className="px-3 py-2 text-center">
          <StatusMark value={player.consumables.weaponEnhancement} label="Weapon enhancement" />
        </td>
      )}

      {/* Missing Enchants */}
      <td
        className={`px-3 py-2 text-center font-mono tabular-nums ${enchantColor(player.missingEnchants)}`}
      >
        {player.missingEnchants === 0 ? <StatusMark value label="All enchants" /> : `${player.missingEnchants} missing`}
      </td>

      {/* Avg iLvl */}
      <td className="px-3 py-2 text-right font-mono tabular-nums">
        {player.avgItemLevel || "—"}
      </td>
    </tr>
  );
}
