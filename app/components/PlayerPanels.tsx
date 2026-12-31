"use client";

import type { AnalysisSnapshot } from "@/lib/analysis-history";
import type { PerformanceGrade } from "@/lib/constants";
import { ART } from "@/lib/game-art";
import { flaskWords } from "@/lib/game-versions";
import { describeFix, isGap, type PlayerSection } from "@/lib/next-action";
import { cn } from "@/lib/utils";
import type { AnalysisResult, MetricPercentile } from "@/lib/wcl-types";
import BentoPanel from "./BentoPanel";
import Delta from "./Delta";
import GameSlot from "./GameSlot";
import GradeStamp from "./GradeStamp";

const ROW = "flex items-center gap-4 py-3.5";

const METRICS: Record<string, { label: string; icon: string }> = {
  activeTime: { label: "Casts per minute", icon: ART.casts },
  consumables: { label: "Consumables", icon: ART.flask },
  enchants: { label: "Enchants", icon: ART.enchants },
  talents: { label: "Talents", icon: ART.talents },
  gearMeta: { label: "Popular gear", icon: ART.gear },
};

/** What a grade is made of, in the fewest words that still say it. */
function evidence({ metric, playerValue, topAvgValue, percentile }: MetricPercentile, data: AnalysisResult): string {
  switch (metric) {
    case "activeTime":
      return `${playerValue} vs ${topAvgValue} for top players`;
    case "enchants":
    case "gearMeta":
      return `${playerValue} of ${topAvgValue} slots`;
    case "consumables": {
      const { flask, food, weaponEnhancement } = data.consumables;
      const missing = [
        flask === false && flaskWords(data.gameVersion),
        food === false && "food",
        weaponEnhancement === false && "weapon buff",
      ].filter(Boolean);
      return missing.length > 0 ? `No ${missing.join(", no ")}` : "All used";
    }
    default:
      return `${percentile}% like the closest top build`;
  }
}

/** What the stage didn't have room for: the rest of the fixes, and what the grade is made of. */
export default function PlayerPanels({
  data,
  previous,
  onOpenSection,
}: {
  data: AnalysisResult;
  previous?: AnalysisSnapshot | null;
  onOpenSection: (section: PlayerSection) => void;
}) {
  const { metrics } = data.metricPercentiles;
  // The first one is on the stage.
  const laterFixes = data.suggestions.filter((s) => !isGap(s)).slice(1);
  if (laterFixes.length === 0 && metrics.length === 0) return null;

  return (
    <div className={cn("grid grid-cols-1 gap-5", laterFixes.length > 0 && metrics.length > 0 && "lg:grid-cols-2")}>
      {laterFixes.length > 0 && (
        <BentoPanel as="h3" title="Then fix">
          <ol className="-my-3.5 divide-y divide-border">
            {laterFixes.map((s) => {
              const { title, detail, icon, section, linkLabel } = describeFix(s, data);
              return (
                <li key={s.title} className={cn(ROW, detail && "items-start")}>
                  <GameSlot icon={icon} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-medium">{title}</p>
                    {detail && <p className="text-sm leading-relaxed text-muted-foreground">{detail}</p>}
                    <button
                      type="button"
                      onClick={() => onOpenSection(section)}
                      className="link inline-flex min-h-6 items-center text-sm"
                    >
                      {linkLabel}
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </BentoPanel>
      )}

      {metrics.length > 0 && (
        <BentoPanel as="h3" title="Prep and play">
          <ul className="-my-3.5 divide-y divide-border">
            {metrics.map((m) => {
              const { label, icon } = METRICS[m.metric] ?? { label: m.label, icon: ART.gear };
              const before = previous?.metrics.find((p) => p.metric === m.metric);
              return (
                <li key={m.metric} className={ROW}>
                  <GameSlot icon={icon} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{label}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {evidence(m, data)}
                      {before && before.percentile !== m.percentile && (
                        <>
                          {" "}
                          <Delta value={m.percentile - before.percentile} suffix="%" />
                        </>
                      )}
                    </p>
                  </div>
                  <GradeStamp grade={m.grade as PerformanceGrade} />
                </li>
              );
            })}
          </ul>
        </BentoPanel>
      )}
    </div>
  );
}
