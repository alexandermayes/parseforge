"use client";

import type { RaidPlayerMetrics } from "@/lib/wcl-types";
import { classColor, ROLE_SORT_ORDER } from "@/lib/constants";
import { flaskWords, type GameVersionId } from "@/lib/game-versions";
import { spacedName } from "@/lib/utils";

/** What a raider's prep is missing, in words. */
function prepGaps({ consumables, missingEnchants }: RaidPlayerMetrics, gameVersion: GameVersionId): string[] {
  return [
    consumables.flask === false && `No ${flaskWords(gameVersion)}`,
    consumables.food === false && "No food",
    consumables.weaponEnhancement === false && "No weapon buff",
    missingEnchants > 0 && `${missingEnchants} missing ${missingEnchants === 1 ? "enchant" : "enchants"}`,
  ].filter((gap) => gap !== false);
}

export default function PlayerQuickGrid({
  players,
  gameVersion,
  onPlayerClick,
}: {
  players: RaidPlayerMetrics[];
  gameVersion: GameVersionId;
  onPlayerClick: (sourceId: number) => void;
}) {
  if (players.length === 0) {
    return (
      <div className="space-y-1">
        <h2 className="text-heading">No raiders in this pull</h2>
        <p className="text-sm text-muted-foreground">The log has no player data for it. Pick another pull above.</p>
      </div>
    );
  }

  const sorted = [...players].sort(
    (a, b) => ROLE_SORT_ORDER[a.role] - ROLE_SORT_ORDER[b.role] || b.throughput - a.throughput,
  );

  return (
    <div className="space-y-3">
      <h2 className="text-heading">Pick a raider to compare with the top players</h2>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((p) => {
          const gaps = prepGaps(p, gameVersion);
          return (
            <li key={p.sourceId}>
              <button
                type="button"
                onClick={() => onPlayerClick(p.sourceId)}
                className="surface-card h-full w-full cursor-pointer space-y-0.5 px-4 py-3 text-left transition-interactive hover:border-muted-foreground/50"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-medium" style={{ color: classColor(p.className) }}>
                    {p.name}
                  </span>
                  <span className="shrink-0 text-sm tabular-nums">
                    {Math.round(p.throughput).toLocaleString("en-US")} {p.role === "Healer" ? "HPS" : "DPS"}
                  </span>
                </span>
                <span className="block text-sm text-muted-foreground">
                  {spacedName(p.spec)} {spacedName(p.className)}
                </span>
                {gaps.length > 0 && <span className="block text-sm text-status-bad">{gaps.join(", ")}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
