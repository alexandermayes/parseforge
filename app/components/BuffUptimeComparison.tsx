"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BuffAnalysis, type AnalysisResult } from "@/lib/wcl-types";
import SpellLink, { buildRankedNames } from "./SpellLink";
import { flaskWords, type GameVersionId } from "@/lib/game-versions";
import { useWowheadTooltips } from "@/lib/use-wowhead";
import { useMemo } from "react";
import ComparisonBar, { ComparisonLegend } from "./ComparisonBar";

export default function BuffUptimeComparison({
  data,
  consumables,
  gameVersion,
}: {
  data: BuffAnalysis;
  consumables: AnalysisResult["consumables"];
  gameVersion: GameVersionId;
}) {
  useWowheadTooltips([data]);
  const rankedNames = useMemo(() => buildRankedNames(data.buffs), [data.buffs]);

  const { missingBuffs, lowUptimeBuffs } = data;
  const flask = flaskWords(gameVersion);
  const prep = [
    { label: `${flask[0].toUpperCase()}${flask.slice(1)}`, value: consumables.flask },
    { label: "Food", value: consumables.food },
    { label: "Weapon buff", value: consumables.weaponEnhancement },
  ].filter(({ value }) => value !== null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Buff uptime</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul aria-label="Prep on this pull" className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {prep.map(({ label, value }) => (
            <li key={label}>
              {label}:{" "}
              <span className={value ? "text-muted-foreground" : "font-medium text-status-bad"}>
                {value ? "Yes" : "No"}
              </span>
            </li>
          ))}
        </ul>
        {data.buffs.length === 0 ? (
          <p className="text-sm text-muted-foreground">This log has no buffs to compare on this pull.</p>
        ) : (
          <>
            {(missingBuffs.length > 0 || lowUptimeBuffs.length > 0) && (
              <p className="text-sm">
                {missingBuffs.length > 0 && (
                  <span className="font-medium text-status-bad">{missingBuffs.length} missing</span>
                )}
                {missingBuffs.length > 0 && lowUptimeBuffs.length > 0 && <>, </>}
                {lowUptimeBuffs.length > 0 && (
                  <span className="font-medium text-status-warn">{lowUptimeBuffs.length} up much less</span>
                )}{" "}
                <span className="text-muted-foreground">than the top players have.</span>
              </p>
            )}
            <ComparisonLegend them="Top players" />
            <ul className="space-y-3">
              {data.buffs.map((b) => (
                <li key={b.guid} className="space-y-1.5">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="min-w-0">
                      <SpellLink name={rankedNames.get(b.guid) ?? b.name} guid={b.guid} gameVersion={gameVersion} />
                      {b.isMissing && <span className="font-medium text-status-bad"> Missing</span>}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      <span className="sr-only">You </span>
                      {b.playerUptime}%<span className="text-muted-foreground"> vs {b.topUptime}%</span>
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <ComparisonBar kind="you" percent={b.playerUptime} className="h-1.5" />
                    <ComparisonBar kind="them" percent={b.topUptime} className="h-1.5" />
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
