"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AbilityShare } from "@/lib/wcl-types";
import SpellLink, { buildRankedNames } from "./SpellLink";
import type { GameVersionId } from "@/lib/game-versions";
import { useWowheadTooltips } from "@/lib/use-wowhead";
import { useMemo } from "react";
import ComparisonBar, { ComparisonLegend } from "./ComparisonBar";

export default function AbilityBreakdown({ data, gameVersion }: { data: AbilityShare[]; gameVersion: GameVersionId }) {
  useWowheadTooltips([data]);
  const rankedNames = useMemo(() => buildRankedNames(data), [data]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Where the throughput came from</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">This log has no damage or healing from this raider on this pull.</p>
        ) : (
          <>
            <ComparisonLegend them="Top players" />
            <ul className="space-y-3">
              {data.map((a) => (
                <li key={a.guid} className="space-y-1.5">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="min-w-0">
                      <SpellLink name={rankedNames.get(a.guid) ?? a.name} guid={a.guid} gameVersion={gameVersion} />
                      {a.playerShare === 0 && <span className="text-muted-foreground"> (you didn&apos;t use it)</span>}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      <span className="sr-only">You </span>
                      {a.playerShare}%<span className="text-muted-foreground"> vs {a.topShare}%</span>
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <ComparisonBar kind="you" percent={a.playerShare} className="h-1.5" />
                    <ComparisonBar kind="them" percent={a.topShare} className="h-1.5" />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
