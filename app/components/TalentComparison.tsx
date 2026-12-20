import { treeIcon } from "@/lib/game-art";
import { cn, spacedName } from "@/lib/utils";
import type { TalentAnalysis, TalentConsensusAnalysis, TalentDiff, TalentTreeSummary } from "@/lib/wcl-types";
import BentoPanel from "./BentoPanel";
import ComparisonBar, { ComparisonLegend } from "./ComparisonBar";
import ComparisonRow from "./ComparisonRow";
import Hint from "./Hint";

const HEAD = "py-2 font-medium";

function TalentConsensus({ data }: { data: TalentConsensusAnalysis }) {
  if (data.sampleSize === 0 || data.talents.length === 0) return null;
  return (
    <BentoPanel as="h4" title="What top players take">
      <div className="space-y-5">
        <p className="text-muted-foreground">
          You match <span className="font-medium text-foreground tabular-nums">{data.matchPercentage}%</span> of what{" "}
          {data.sampleSize} ranked {data.sampleSize === 1 ? "player takes" : "players take"}.
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th scope="col" className={HEAD}>
                Talent
              </th>
              <th scope="col" className={cn(HEAD, "w-32 sm:w-56")}>
                Taken by
              </th>
              <th scope="col" className={cn(HEAD, "w-12 text-right")}>
                You
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.talents.map((t) => (
              <tr key={t.id}>
                <th scope="row" className="py-2 pr-3 text-left font-medium">
                  {t.name}
                </th>
                <td className="py-2">
                  <div className="flex items-center gap-2">
                    <ComparisonBar kind="them" percent={t.percentage} className="h-1.5 flex-1" />
                    <span className="w-10 text-right text-muted-foreground tabular-nums">{t.percentage}%</span>
                  </div>
                </td>
                <td
                  className={cn(
                    "py-2 text-right",
                    t.playerHasTalent
                      ? "text-status-good"
                      : t.percentage >= 50
                        ? "font-medium text-status-bad"
                        : "text-muted-foreground",
                  )}
                >
                  {t.playerHasTalent ? "Yes" : "No"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </BentoPanel>
  );
}

function TalentDiffTable({ diffs, them }: { diffs: TalentDiff[]; them: string }) {
  return (
    <table className="w-full max-w-xl text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th scope="col" className={HEAD}>
            Talent
          </th>
          <th scope="col" className={cn(HEAD, "text-right")}>
            You
          </th>
          <th scope="col" className={cn(HEAD, "text-right")}>
            {them}
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border tabular-nums">
        {diffs.map((d) => (
          <tr key={d.guid}>
            <th scope="row" className="py-2 pr-3 text-left font-medium">
              {d.name}
            </th>
            <td className="py-2 text-right">{d.playerPoints}</td>
            <td className="py-2 text-right text-muted-foreground">{d.topPoints}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Points in each tree, side by side as the talent pane has them. */
function Trees({ trees, className, them }: { trees: TalentTreeSummary; className: string; them: string | null }) {
  const { playerDistribution, topDistribution, treeNames } = trees;
  const compared = them !== null && topDistribution.length > 0;
  const max = Math.max(...playerDistribution, ...topDistribution, 1);
  return (
    <div className="space-y-5">
      {compared && <ComparisonLegend them={them} />}
      <ul className="grid grid-cols-1 gap-x-12 gap-y-5 md:grid-cols-3">
        {treeNames.map((name, i) => (
          <ComparisonRow
            key={name}
            icon={treeIcon(className, i)}
            dim={!playerDistribution[i]}
            name={name}
            you={playerDistribution[i] ?? 0}
            them={compared ? (topDistribution[i] ?? 0) : null}
            max={max}
            unit=""
          />
        ))}
      </ul>
    </div>
  );
}

export default function TalentComparison({
  data,
  consensus,
  className,
}: {
  data: TalentAnalysis;
  consensus?: TalentConsensusAnalysis;
  /** The raider's class, as Warcraft Logs writes it. */
  className: string;
}) {
  const { topPlayer, treeSummary, diffs, matchPercentage, totalDiffs } = data;
  return (
    <div className="space-y-5">
      <BentoPanel
        as="h4"
        title="Talent points"
        hint={
          topPlayer && (
            <Hint label={`Why ${topPlayer.name}`}>
              {topPlayer.name} is the top-ranked player whose build is closest to yours.
            </Hint>
          )
        }
      >
        <div className="space-y-6">
          {topPlayer ? (
            <p className="text-muted-foreground">
              {totalDiffs === 0 ? (
                <>The same build as {topPlayer.name}.</>
              ) : (
                <>
                  <span className="font-medium text-foreground tabular-nums">
                    {totalDiffs} {totalDiffs === 1 ? "point" : "points"}
                  </span>{" "}
                  away from {topPlayer.name}, {spacedName(topPlayer.spec)}
                  {matchPercentage !== null && <span className="tabular-nums"> ({matchPercentage}% the same)</span>}.
                </>
              )}
            </p>
          ) : (
            !treeSummary && (
              <p className="text-sm text-muted-foreground">This log doesn&apos;t record this raider&apos;s talents.</p>
            )
          )}
          {treeSummary && <Trees trees={treeSummary} className={className} them={topPlayer?.name ?? null} />}
          {diffs.length > 0 && <TalentDiffTable diffs={diffs} them={topPlayer?.name ?? "Top player"} />}
        </div>
      </BentoPanel>

      {consensus && <TalentConsensus data={consensus} />}
    </div>
  );
}
