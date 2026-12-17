"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CastAnalysis } from "@/lib/wcl-types";
import SpellLink, { buildRankedNames } from "./SpellLink";
import type { GameVersionId } from "@/lib/game-versions";
import { useWowheadTooltips } from "@/lib/use-wowhead";
import { useMemo } from "react";
import ComparisonBar from "./ComparisonBar";

export default function CastEfficiency({ data, gameVersion }: { data: CastAnalysis; gameVersion: GameVersionId }) {
  useWowheadTooltips([data]);
  const rankedNames = useMemo(() => buildRankedNames(data.casts), [data.casts]);

  const rates = [
    { label: "You", value: data.playerActiveTime, kind: "you" as const },
    ...(data.topActiveTime > 0
      ? [{ label: "Top players", value: data.topActiveTime, kind: "them" as const }]
      : []),
  ];
  const max = Math.max(...rates.map((r) => r.value), 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Casts per minute</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <dl className="max-w-md space-y-2 text-sm">
          {rates.map(({ label, value, kind }) => (
            <div key={label} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium tabular-nums">{value.toFixed(1)}</dd>
              <dd aria-hidden className="col-span-2">
                <ComparisonBar kind={kind} percent={(value / max) * 100} />
              </dd>
            </div>
          ))}
        </dl>
        {data.casts.length === 0 ? (
          <p className="text-sm text-muted-foreground">This log has no casts from this raider on this pull.</p>
        ) : (
          <Table className="max-sm:[&_td]:px-1 max-sm:[&_th]:px-1">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col">Ability</TableHead>
                <TableHead scope="col" className="text-right">You</TableHead>
                <TableHead scope="col" className="text-right">Top</TableHead>
                <TableHead scope="col" className="text-right">Difference</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.casts.map((c) => {
                // The engine counts how far ahead the top players are. Shown
                // from the raider's side, behind is a minus.
                const diff = -c.cpmDiff;
                return (
                  <TableRow key={c.guid}>
                    <TableCell className="font-medium whitespace-normal">
                      <SpellLink name={rankedNames.get(c.guid) ?? c.name} guid={c.guid} gameVersion={gameVersion} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{c.playerCpm.toFixed(1)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{c.topCpm.toFixed(1)}</TableCell>
                    <TableCell
                      className={`text-right tabular-nums ${
                        diff < -1 ? "text-status-bad" : diff > 1 ? "text-status-good" : "text-muted-foreground"
                      }`}
                    >
                      {diff > 0 ? "+" : diff < 0 ? "\u2212" : ""}
                      {Math.abs(diff).toFixed(1)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
