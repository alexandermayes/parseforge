"use client";

import { RaidPlayerMetrics } from "@/lib/wcl-types";
import { classColor, ROLE_SORT_ORDER } from "@/lib/constants";
import StatusMark from "./StatusMark";

export default function PlayerQuickGrid({
  players,
  onPlayerClick,
}: {
  players: RaidPlayerMetrics[];
  onPlayerClick: (sourceId: number) => void;
}) {
  const sorted = [...players].sort((a, b) => {
    const roleOrder = ROLE_SORT_ORDER[a.role] - ROLE_SORT_ORDER[b.role];
    if (roleOrder !== 0) return roleOrder;
    return b.throughput - a.throughput;
  });

  return (
    <div className="space-y-3">
      <p className="text-caption">
        Select a player to analyze their performance against top-ranked players.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {sorted.map((p) => {
          const playerColor = classColor(p.className);
          const metricLabel = p.role === "Healer" ? "HPS" : "DPS";
          const enchantOk = p.missingEnchants === 0;

          return (
            <button
              key={p.sourceId}
              onClick={() => onPlayerClick(p.sourceId)}
              className="flex items-center gap-3 rounded-lg border border-white/[0.06] bg-surface-1 hover:bg-surface-2 transition-interactive px-3 py-2.5 text-left group"
            >
              {/* Class color bar */}
              <div
                className="w-1 h-8 rounded-full shrink-0"
                style={{ backgroundColor: playerColor }}
              />

              {/* Name + spec */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="font-medium text-sm truncate group-hover:underline"
                    style={{ color: playerColor }}
                  >
                    {p.name}
                  </span>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {p.spec}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-mono">{Math.round(p.throughput).toLocaleString()} {metricLabel}</span>
                  {p.avgItemLevel > 0 && (
                    <span className="font-mono">ilvl {p.avgItemLevel}</span>
                  )}
                </div>
              </div>

              {/* Quick status icons */}
              <div className="flex items-center gap-1 shrink-0">
                <StatusMark value={p.consumables.flask} label="Flask" className="w-3.5 h-3.5" />
                <StatusMark value={p.consumables.food} label="Food" className="w-3.5 h-3.5" />
                {p.consumables.weaponEnhancement !== null && (
                  <StatusMark value={p.consumables.weaponEnhancement} label="Weapon enhancement" className="w-3.5 h-3.5" />
                )}
                {!enchantOk && (
                  <span className="text-[10px] text-status-bad font-mono ml-0.5">
                    {p.missingEnchants}E<span className="sr-only"> missing enchants</span>
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
      <div className="flex gap-3 text-caption text-[10px]">
        <span>
          Icons: Flask / Food
          {players.some((p) => p.consumables.weaponEnhancement !== null) && " / Wep Enh"}
        </span>
        <span>E = missing enchants</span>
      </div>
    </div>
  );
}
