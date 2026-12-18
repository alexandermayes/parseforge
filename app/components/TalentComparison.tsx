"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { spacedName } from "@/lib/utils";
import ComparisonBar from "./ComparisonBar";
import Hint from "./Hint";
import { TalentAnalysis, TalentConsensusAnalysis, TalentDiff, TalentTreeSummary } from "@/lib/wcl-types";

function TalentConsensus({ data }: { data: TalentConsensusAnalysis }) {
  if (data.sampleSize === 0 || data.talents.length === 0) return null;

  const matchColor =
    data.matchPercentage >= 90
      ? "badge-good"
      : data.matchPercentage >= 70
        ? "badge-warn"
        : "badge-bad";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle>What top players take</CardTitle>
          <Badge variant="outline" className={matchColor}>
            {data.matchPercentage}% match ({data.sampleSize} ranked player{data.sampleSize !== 1 ? "s" : ""})
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_120px_50px] gap-2 text-label border-b border-border pb-2">
            <span>Talent</span>
            <span>Taken by</span>
            <span className="text-center">You</span>
          </div>
          {data.talents.map((t) => {
            const isConsensusMissing = t.percentage >= 50 && !t.playerHasTalent;
            return (
              <div
                key={t.id}
                className={`grid grid-cols-[1fr_120px_50px] gap-2 text-sm py-1 items-center ${
                  isConsensusMissing ? "bg-status-bad/5 rounded px-1" : ""
                }`}
              >
                <span className="truncate">{t.name}</span>
                <div className="flex items-center gap-2">
                  <ComparisonBar kind="them" percent={t.percentage} className="h-1.5 flex-1" />
                  <span className="text-xs tabular-nums text-muted-foreground w-8 text-right">
                    {t.percentage}%
                  </span>
                </div>
                <span className="text-center">
                  <span
                    className={
                      t.playerHasTalent
                        ? "text-status-good"
                        : t.percentage >= 50
                          ? "text-status-bad"
                          : "text-muted-foreground"
                    }
                  >
                    {t.playerHasTalent ? "Yes" : "No"}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function ClosestBuildHint({ name }: { name: string }) {
  return <Hint label={`Why ${name}`}>{name} is the top-ranked player whose build is closest to yours.</Hint>;
}

function MatchBadge({ data }: { data: TalentAnalysis }) {
  if (data.matchPercentage === null) return null;
  if (data.totalDiffs === 0) return <Badge variant="status_good">Matching</Badge>;
  return (
    <Badge variant="outline">
      {data.matchPercentage}% match, {data.totalDiffs} point{data.totalDiffs !== 1 ? "s" : ""} different
    </Badge>
  );
}

function TalentDiffTable({ diffs }: { diffs: TalentDiff[] }) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_50px_50px] gap-2 text-label border-b border-border pb-2">
        <span>Talent</span>
        <span className="text-center">You</span>
        <span className="text-center">Them</span>
      </div>
      {diffs.map((d) => (
        <div key={d.guid} className="grid grid-cols-[1fr_50px_50px] gap-2 text-sm py-0.5">
          <span className="truncate">{d.name}</span>
          <span className="text-center tabular-nums">{d.playerPoints}</span>
          <span className="text-center tabular-nums text-muted-foreground">{d.topPoints}</span>
        </div>
      ))}
    </div>
  );
}

function TreeComparison({ data, treeSummary }: { data: TalentAnalysis; treeSummary: TalentTreeSummary }) {
  const { playerDistribution, topDistribution, treeNames } = treeSummary;
  const hasTopComparison = topDistribution.length > 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle>Talent build</CardTitle>
          <MatchBadge data={data} />
        </div>
      </CardHeader>
      <CardContent>
        {/* Spec summary */}
        <div className="flex items-center gap-3 mb-4">
          <div className="text-sm">
            <span className="text-muted-foreground">You: </span>
            <span className="tabular-nums font-medium">{playerDistribution.join(" / ")}</span>
          </div>
          {hasTopComparison && (
            <>
              <span className="text-muted-foreground">vs</span>
              <div className="text-sm">
                <span className="text-muted-foreground">{data.topPlayer?.name ?? "Top"}: </span>
                <span className="tabular-nums font-medium">{topDistribution.join(" / ")}</span>
              </div>
              {data.topPlayer && <ClosestBuildHint name={data.topPlayer.name} />}
            </>
          )}
        </div>

        {/* Per-tree breakdown */}
        <div className="space-y-3">
          {treeNames.map((name, i) => {
            const player = playerDistribution[i] ?? 0;
            const top = hasTopComparison ? (topDistribution[i] ?? 0) : 0;
            const maxPts = Math.max(player, top, 1);

            return (
              <div key={name} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{name}</span>
                  <div className="flex items-center gap-3 text-xs tabular-nums">
                    <span>{player} pts</span>
                    {hasTopComparison && (
                      <span className="text-muted-foreground">vs {top}</span>
                    )}
                  </div>
                </div>
                <div className="flex gap-1 items-center">
                  <ComparisonBar kind="you" percent={(player / maxPts) * 100} className="h-1.5 flex-1" />
                  {hasTopComparison && (
                    <ComparisonBar kind="them" percent={(top / maxPts) * 100} className="h-1.5 flex-1" />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-status-info" /> You ({spacedName(data.playerSpec)})
          </span>
          {hasTopComparison && data.topPlayer && (
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-muted-foreground/60" /> {data.topPlayer.name} ({spacedName(data.topPlayer.spec)})
            </span>
          )}
        </div>

        {data.diffs.length > 0 && (
          <div className="mt-5">
            <TalentDiffTable diffs={data.diffs} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function TalentComparison({
  data,
  consensus,
}: {
  data: TalentAnalysis;
  consensus?: TalentConsensusAnalysis;
}) {
  return (
    <div className="space-y-4">
      {data.treeSummary ? (
        <TreeComparison data={data} treeSummary={data.treeSummary} />
      ) : data.topPlayer ? (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle>Talent build</CardTitle>
              <MatchBadge data={data} />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              Compared with {data.topPlayer.name} ({spacedName(data.topPlayer.spec)})
              <ClosestBuildHint name={data.topPlayer.name} />
            </p>
            {data.diffs.length > 0 && <TalentDiffTable diffs={data.diffs} />}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Talent build</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              This log doesn&apos;t record this raider&apos;s talents.
            </p>
          </CardContent>
        </Card>
      )}

      {consensus && <TalentConsensus data={consensus} />}
    </div>
  );
}
