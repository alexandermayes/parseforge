"use client";

import { useMemo } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { iconName } from "@/lib/game-art";
import type { GameVersionId } from "@/lib/game-versions";
import { useWowheadTooltips } from "@/lib/use-wowhead";
import type { CastAnalysis } from "@/lib/wcl-types";
import BentoPanel from "./BentoPanel";
import ComparisonBar from "./ComparisonBar";
import GameSlot from "./GameSlot";
import SpellLink, { buildRankedNames } from "./SpellLink";

export default function CastEfficiency({ data, gameVersion }: { data: CastAnalysis; gameVersion: GameVersionId }) {
  useWowheadTooltips([data]);
  const rankedNames = useMemo(() => buildRankedNames(data.casts), [data.casts]);

  const rates = [
    { label: "You", value: data.playerActiveTime, kind: "you" as const },
    ...(data.topActiveTime > 0 ? [{ label: "Top players", value: data.topActiveTime, kind: "them" as const }] : []),
  ];
  const max = Math.max(...rates.map((r) => r.value), 1);

  return (
    <BentoPanel as="h4" title="Casts per minute">
      <div className="space-y-6">
        <dl className="grid grid-cols-1 max-w-2xl gap-x-12 gap-y-5 sm:grid-cols-2">
          {rates.map(({ label, value, kind }) => (
            <div key={label} className="flex flex-col-reverse gap-1.5">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="space-y-2">
                <span className="text-2xl font-semibold tabular-nums">{value.toFixed(1)}</span>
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
                <TableHead scope="col" className="text-right">
                  You
                </TableHead>
                <TableHead scope="col" className="text-right">
                  Top
                </TableHead>
                <TableHead scope="col" className="text-right">
                  Difference
                </TableHead>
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
                      <span className="flex items-center gap-2.5">
                        <GameSlot size="sm" icon={iconName(c.icon)} dim={c.playerCpm === 0} />
                        <SpellLink
                          name={rankedNames.get(c.guid) ?? c.name}
                          guid={c.guid}
                          gameVersion={gameVersion}
                          icon={false}
                        />
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{c.playerCpm.toFixed(1)}</TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {c.topCpm.toFixed(1)}
                    </TableCell>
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
      </div>
    </BentoPanel>
  );
}
