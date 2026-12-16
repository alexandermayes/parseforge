"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NumberTicker } from "@/components/ui/number-ticker";
import { BorderBeam } from "@/components/ui/border-beam";
import { DpsComparison as DpsData, HealerComparison } from "@/lib/wcl-types";
import { AnalysisSnapshot } from "@/lib/analysis-history";
import { ordinalSuffix } from "@/lib/utils";
import {
  getPerformanceGrade,
  GRADE_COLORS,
  percentileColor,
  percentileBg,
  overhealColor,
  activityColor,
} from "@/lib/constants";

function formatDps(dps: number): string {
  if (dps >= 1000) return `${(dps / 1000).toFixed(1)}k`;
  return dps.toFixed(0);
}

// Mirrors GRADE_COLORS' S/A/B/C/D -> artifact/epic/rare/uncommon/common tier
// mapping (lib/constants.ts) so the beam and the grade badge always agree.
const GRADE_BEAM_COLORS: Record<string, { from: string; to: string }> = {
  S: { from: "var(--tier-artifact)", to: "var(--tier-artifact)" },
  A: { from: "var(--tier-epic)", to: "var(--tier-epic)" },
  B: { from: "var(--tier-rare)", to: "var(--tier-rare)" },
  C: { from: "var(--tier-uncommon)", to: "var(--tier-uncommon)" },
  D: { from: "var(--tier-common)", to: "var(--tier-common)" },
};

export default function DpsComparison({ data, role = "dps", healer, previousSnapshot }: { data: DpsData; role?: "dps" | "healer"; healer?: HealerComparison; previousSnapshot?: AnalysisSnapshot | null }) {
  const metricLabel = role === "healer" ? "HPS" : "DPS";
  const prevDps = previousSnapshot?.dps ?? 0;
  const maxDps = Math.max(data.playerDps, data.topDps, data.medianDps, prevDps);
  const { percentile } = data;
  const grade = percentile === null ? null : getPerformanceGrade(percentile);
  const beamColors = GRADE_BEAM_COLORS[grade ?? "D"];
  const playerColor = percentile === null ? "" : percentileColor(percentile);

  const barWidth = (dps: number) =>
    maxDps > 0 ? `${(dps / maxDps) * 100}%` : "0%";

  return (
    <Card className="relative overflow-hidden">
      <BorderBeam
        size={80}
        duration={10}
        colorFrom={beamColors.from}
        colorTo={beamColors.to}
        borderWidth={1}
      />
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{metricLabel} Performance</CardTitle>
          {percentile === null || grade === null ? (
            <Badge variant="outline" title="Warcraft Logs ranks kills on public reports, and can take a few minutes to rank a new one.">
              Not ranked
            </Badge>
          ) : (
            <div className="flex items-center gap-2">
              <Badge variant="outline" className={`${GRADE_COLORS[grade]} text-base font-bold px-2.5`}>
                {grade}
              </Badge>
              <Badge variant="outline" className={percentileBg(percentile)}>
                <span>
                  <NumberTicker value={percentile} className={`${playerColor} font-mono`} />
                  {ordinalSuffix(percentile)} percentile
                </span>
              </Badge>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3">
          {/* Player DPS */}
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <span>You</span>
              <span className={`font-mono font-bold ${playerColor}`}>
                <NumberTicker
                  value={Math.round(data.playerDps)}
                  className={playerColor}
                />{" "}
                {metricLabel}
                {previousSnapshot && (
                  <span className={`ml-1.5 text-xs font-medium ${data.playerDps >= prevDps ? "text-status-good" : "text-status-bad"}`}>
                    ({data.playerDps >= prevDps ? "+" : ""}{Math.round(data.playerDps - prevDps)} from last)
                  </span>
                )}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-surface-2">
              <div
                className="h-full rounded-full progress-gradient-blue transition-all"
                style={{ width: barWidth(data.playerDps) }}
              />
            </div>
          </div>

          {/* Previous DPS */}
          {previousSnapshot && (
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Previous</span>
                <span className="font-mono text-muted-foreground">
                  {formatDps(prevDps)} {metricLabel}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full bg-arcane-from/50 transition-all"
                  style={{ width: barWidth(prevDps) }}
                />
              </div>
            </div>
          )}

          {data.sampleSize > 0 && (<>
          {/* Median DPS */}
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Median of top {data.sampleSize}</span>
              <span className="font-mono text-muted-foreground">
                {formatDps(data.medianDps)} {metricLabel}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-surface-3 transition-all"
                style={{ width: barWidth(data.medianDps) }}
              />
            </div>
          </div>

          {/* Top DPS */}
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Top</span>
              <span className="font-mono text-muted-foreground">
                {formatDps(data.topDps)} {metricLabel}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-surface-2">
              <div
                className="h-full rounded-full progress-gradient-gold transition-all"
                style={{ width: barWidth(data.topDps) }}
              />
            </div>
          </div>
          </>)}
        </div>

        {role === "healer" && healer && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-sm">
              <span className="text-body-sm text-muted-foreground">Overheal</span>
              <span className="font-mono text-sm">
                <span className={healer.hasHealing ? overhealColor(healer.overhealPercent) : "text-muted-foreground"}>
                  You: {healer.hasHealing ? `${healer.overhealPercent}%` : "—"}
                </span>
                <span className="text-muted-foreground"> &middot; </span>
                <span className={overhealColor(healer.topOverhealPercent)}>
                  Top: {healer.topOverhealPercent}%
                </span>
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-body-sm text-muted-foreground">Uptime</span>
              <span className="font-mono text-sm">
                <span className={healer.hasHealing ? activityColor(healer.activityPercent) : "text-muted-foreground"}>
                  You: {healer.hasHealing ? `${healer.activityPercent}%` : "—"}
                </span>
                <span className="text-muted-foreground"> &middot; </span>
                <span className={activityColor(healer.topActivityPercent)}>
                  Top: {healer.topActivityPercent}%
                </span>
              </span>
            </div>
          </div>
        )}

        {data.sampleSize === 0 ? (
          <p className="text-sm text-muted-foreground">
            No ranked parses for this spec and boss yet, so there is nothing to compare with.
          </p>
        ) : data.gapToMedian > 0 && (
          <p className="text-sm text-muted-foreground">
            {data.gapToMedian}% below the median of the top {data.sampleSize} parses &middot;{" "}
            {data.gapToTop}% below the best
          </p>
        )}

        <p className="text-xs text-muted-foreground">
          Fight duration: {Math.round(data.fightDuration / 1000)}s
        </p>
      </CardContent>
    </Card>
  );
}
