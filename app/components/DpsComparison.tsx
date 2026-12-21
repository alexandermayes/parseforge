import { activityColor, overhealColor } from "@/lib/constants";
import type { AnalysisSnapshot } from "@/lib/analysis-history";
import type { DpsComparison as DpsData, HealerComparison } from "@/lib/wcl-types";
import BentoPanel from "./BentoPanel";
import ComparisonBar from "./ComparisonBar";

/** The raider's number beside every other one it can be held against. */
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
  const numbers = [
    { label: "You", value: data.playerDps, kind: "you" as const },
    ...(previousSnapshot ? [{ label: "You, last report", value: previousSnapshot.dps, kind: "them" as const }] : []),
    ...(data.sampleSize > 0
      ? [
          { label: `Median of the top ${data.sampleSize}`, value: data.medianDps, kind: "them" as const },
          { label: "Best ranked parse", value: data.topDps, kind: "them" as const },
        ]
      : []),
  ];
  const max = Math.max(...numbers.map((n) => n.value), 1);

  return (
    <BentoPanel as="h4" title={`${metric} against ranked parses`}>
      <div className="space-y-6">
        <dl className="grid gap-x-12 gap-y-5 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
          {numbers.map(({ label, value, kind }) => (
            <div key={label} className="flex flex-col-reverse gap-1.5">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="space-y-2">
                <span className="text-2xl font-semibold tabular-nums">
                  {Math.round(value).toLocaleString("en-US")}{" "}
                  <span className="text-base font-normal text-muted-foreground">{metric}</span>
                </span>
                <ComparisonBar percent={(value / max) * 100} kind={kind} />
              </dd>
            </div>
          ))}
        </dl>

        {role === "healer" && healer && (
          <table className="w-full max-w-md text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th scope="col" className="py-2 font-medium">
                  Healing
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  You
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Top healers
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {[
                {
                  label: "Overheal",
                  you: healer.overhealPercent,
                  top: healer.topOverhealPercent,
                  color: overhealColor,
                },
                {
                  label: "Time spent healing",
                  you: healer.activityPercent,
                  top: healer.topActivityPercent,
                  color: activityColor,
                },
              ].map(({ label, you, top, color }) => (
                <tr key={label}>
                  <th scope="row" className="py-2 text-left font-normal">
                    {label}
                  </th>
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

        {data.sampleSize === 0 && (
          <p className="text-sm text-muted-foreground">No ranked parses for this spec and boss yet.</p>
        )}
      </div>
    </BentoPanel>
  );
}
