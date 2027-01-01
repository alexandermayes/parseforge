"use client";

import { classColor, ROLE_SORT_ORDER } from "@/lib/constants";
import { classIcon } from "@/lib/game-art";
import type { GameVersionId } from "@/lib/game-versions";
import { prepGaps } from "@/lib/raid-talk";
import { spacedName } from "@/lib/utils";
import type { RaidPlayerMetrics } from "@/lib/wcl-types";
import BentoPanel from "./BentoPanel";
import GameSlot from "./GameSlot";

/** Everyone in the pull, for someone who came to the Player tab without picking anybody. */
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
      <BentoPanel title="No raiders in this pull">
        <p className="text-muted-foreground">Pick another pull above.</p>
      </BentoPanel>
    );
  }

  const sorted = [...players].sort(
    (a, b) => ROLE_SORT_ORDER[a.role] - ROLE_SORT_ORDER[b.role] || b.throughput - a.throughput,
  );

  return (
    <BentoPanel title="Pick a raider">
      <ul className="settle -mx-3 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((p) => {
          const gaps = prepGaps(p, gameVersion);
          return (
            <li key={p.sourceId}>
              <button
                type="button"
                onClick={() => onPlayerClick(p.sourceId)}
                className="press flex h-full w-full cursor-pointer items-center gap-3 rounded-md p-3 text-left hover:bg-surface-2 dark:hover:bg-surface-3"
              >
                <GameSlot icon={classIcon(p.className)} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate font-medium" style={{ color: classColor(p.className) }}>
                      {p.name}
                    </span>
                    <span className="shrink-0 text-sm tabular-nums">
                      <span className="font-semibold">{Math.round(p.throughput).toLocaleString("en-US")}</span>{" "}
                      <span className="text-muted-foreground">{p.role === "Healer" ? "HPS" : "DPS"}</span>
                    </span>
                  </span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {spacedName(p.spec)} {spacedName(p.className)}
                  </span>
                  {gaps.length > 0 && (
                    <span className="block text-sm text-status-bad">{gaps.map((gap) => gap.label).join(", ")}</span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </BentoPanel>
  );
}
