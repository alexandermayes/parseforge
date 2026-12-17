"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AbilityPriorityEntry } from "@/lib/wcl-types";
import SpellLink, { buildRankedNames } from "./SpellLink";
import type { GameVersionId } from "@/lib/game-versions";
import { useWowheadTooltips } from "@/lib/use-wowhead";
import { useMemo } from "react";
import Hint from "./Hint";

function RangeBar({
  min,
  max,
  avg,
  player,
}: {
  min: number;
  max: number;
  avg: number;
  player: number;
}) {
  // Scale to 0-100 range based on the max value we need to show
  const ceiling = Math.max(max, player, 1);
  const scale = (v: number) => Math.min((v / ceiling) * 100, 100);

  const minPos = scale(min);
  const maxPos = scale(max);
  const avgPos = scale(avg);
  const playerPos = scale(player);

  return (
    <div aria-hidden className="relative h-4 w-full rounded-sm bg-surface-3">
      {/* Range bar (min-max) */}
      <div
        className="absolute top-1 h-2 rounded-sm bg-muted-foreground/40"
        style={{ left: `${minPos}%`, width: `${Math.max(maxPos - minPos, 1)}%` }}
      />
      {/* Avg marker */}
      <div
        className="absolute top-0.5 h-3 w-0.5 bg-foreground"
        style={{ left: `${avgPos}%` }}
      />
      {/* Player marker */}
      <div
        className="absolute top-0 h-4 w-1 rounded-sm bg-status-info"
        style={{ left: `${Math.max(playerPos - 0.5, 0)}%` }}
      />
    </div>
  );
}

export default function AbilityPriorityHeatmap({
  data,
  gameVersion,
}: {
  data: AbilityPriorityEntry[];
  gameVersion: GameVersionId;
}) {
  useWowheadTooltips([data]);
  const rankedNames = useMemo(() => buildRankedNames(data), [data]);

  if (data.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-1">
          <CardTitle>What top players lean on</CardTitle>
          <Hint label="About this list">Each ability&apos;s share of the total, most relied on first.</Hint>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-4 w-1 rounded-sm bg-status-info" /> You
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-3 w-0.5 bg-foreground" /> Top average
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2 w-4 rounded-sm bg-muted-foreground/40" /> Top range
          </span>
        </p>
        <ol className="divide-y divide-border border-t border-border">
          {data.map((entry) => {
            const { shareDeviation: diff } = entry;
            return (
              <li
                key={entry.guid}
                className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 py-2 text-sm sm:grid-cols-[1.5rem_minmax(0,1fr)_14rem_10rem] sm:gap-x-4"
              >
                <span className="text-muted-foreground tabular-nums">{entry.rank}</span>
                <span className="min-w-0">
                  <SpellLink name={rankedNames.get(entry.guid) ?? entry.name} guid={entry.guid} gameVersion={gameVersion} />
                </span>
                <span className="text-right tabular-nums">
                  {entry.playerShare}%<span className="text-muted-foreground"> vs {entry.avgTopShare}%</span>{" "}
                  <span
                    className={
                      diff > 2 ? "text-status-good" : diff < -2 ? "text-status-bad" : "text-muted-foreground"
                    }
                  >
                    ({diff > 0 ? "+" : diff < 0 ? "\u2212" : ""}
                    {Math.abs(diff)})
                  </span>
                </span>
                <div className="col-span-2 col-start-2 sm:col-span-1 sm:col-start-4">
                  <RangeBar
                    min={entry.minTopShare}
                    max={entry.maxTopShare}
                    avg={entry.avgTopShare}
                    player={entry.playerShare}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
