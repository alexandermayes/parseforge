"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DpsComparison as DpsData, HealerComparison } from "@/lib/wcl-types";
import type { AnalysisSnapshot } from "@/lib/analysis-history";
import { activityColor, overhealColor } from "@/lib/constants";
import { formatFightTime } from "@/lib/utils";
import ComparisonBar from "./ComparisonBar";

export default function DpsComparison({
  data,
  role = "dps",
  healer,
  previousSnapshot,
}: {
  data: DpsData;
  role?: "dps" | "healer";
  healer?: HealerComparison;
  previousSnapshot?: AnalysisSnapshot | null;
}) {
  const metric = role === "healer" ? "HPS" : "DPS";
  const rows = [
    { label: "You", value: data.playerDps, kind: "you" as const },
    ...(previousSnapshot
      ? [{ label: "You, last report", value: previousSnapshot.dps, kind: "them" as const }]
      : []),
    ...(data.sampleSize > 0
      ? [
          { label: `Median of the top ${data.sampleSize}`, value: data.medianDps, kind: "them" as const },
          { label: "Best ranked parse", value: data.topDps, kind: "them" as const },
        ]
      : []),
  ];
  const max = Math.max(...rows.map((r) => r.value), 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{metric} against ranked parses</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <dl className="space-y-3">
          {rows.map(({ label, value, kind }) => (
            <div key={label} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-sm">
              <dt className={kind === "you" ? "font-medium" : "text-muted-foreground"}>{label}</dt>
              <dd className={`tabular-nums ${kind === "you" ? "font-medium" : "text-muted-foreground"}`}>
                {Math.round(value).toLocaleString("en-US")} {metric}
              </dd>
              <dd aria-hidden className="col-span-2">
                <ComparisonBar percent={(value / max) * 100} kind={kind} />
              </dd>
            </div>
          ))}
        </dl>

        {role === "healer" && healer && (
          <table className="w-full max-w-md text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th scope="col" className="py-2 font-medium">Healing</th>
                <th scope="col" className="py-2 text-right font-medium">You</th>
                <th scope="col" className="py-2 text-right font-medium">Top healers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {[
                { label: "Overheal", you: healer.overhealPercent, top: healer.topOverhealPercent, color: overhealColor },
                {
                  label: "Time spent healing",
                  you: healer.activityPercent,
                  top: healer.topActivityPercent,
                  color: activityColor,
                },
              ].map(({ label, you, top, color }) => (
                <tr key={label}>
                  <th scope="row" className="py-2 text-left font-normal">{label}</th>
                  <td className={`py-2 text-right ${healer.hasHealing ? color(you) : "text-muted-foreground"}`}>
                    {healer.hasHealing ? `${you}%` : "No healing"}
                  </td>
                  <td className="py-2 text-right text-muted-foreground">
                    {healer.topSampleCount > 0 ? `${top}%` : "No data"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <p className="text-sm text-muted-foreground">
          {data.sampleSize === 0
            ? "There are no ranked parses for this spec and boss yet, so there is nothing to compare with."
            : data.gapToTop > 0 && `${data.gapToTop}% below the best ranked parse.`}{" "}
          The pull lasted {formatFightTime(data.fightDuration)}.
        </p>
      </CardContent>
    </Card>
  );
}
