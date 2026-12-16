"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-lg">Talent Consensus</CardTitle>
          <Badge variant="outline" className={matchColor}>
            {data.matchPercentage}% match ({data.sampleSize} ranked player{data.sampleSize !== 1 ? "s" : ""})
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_120px_50px] gap-2 text-label border-b border-border/50 pb-2">
            <span>Talent</span>
            <span>Usage</span>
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
                  <div className="flex-1 bar-sm rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        t.percentage >= 80
                          ? "bg-gold-from"
                          : t.percentage >= 50
                            ? "bg-gold-from/60"
                            : "bg-surface-3/40"
                      }`}
                      style={{ width: `${t.percentage}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono text-muted-foreground w-8 text-right">
                    {t.percentage}%
                  </span>
                </div>
                <span className="text-center">
                  <span
                    aria-hidden
                    className={
                      t.playerHasTalent
                        ? "text-status-good"
                        : t.percentage >= 50
                          ? "text-status-bad"
                          : "text-muted-foreground"
                    }
                  >
                    {t.playerHasTalent ? "\u2713" : "\u2717"}
                  </span>
                  <span className="sr-only">{t.playerHasTalent ? "Taken" : "Not taken"}</span>
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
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
      <div className="grid grid-cols-[1fr_50px_50px] gap-2 text-label border-b border-border/50 pb-2">
        <span>Talent</span>
        <span className="text-center">You</span>
        <span className="text-center">Them</span>
      </div>
      {diffs.map((d) => (
        <div key={d.guid} className="grid grid-cols-[1fr_50px_50px] gap-2 text-sm py-0.5">
          <span className="truncate">{d.name}</span>
          <span className="text-center font-mono">{d.playerPoints}</span>
          <span className="text-center font-mono text-arcane-from">{d.topPoints}</span>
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
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-lg">Talent Build</CardTitle>
          <MatchBadge data={data} />
        </div>
      </CardHeader>
      <CardContent>
        {data.topPlayer && (
          <p className="text-sm text-muted-foreground mb-3">
            Compared with {data.topPlayer.name}, the top-ranked player whose build is closest to yours.
          </p>
        )}
        {/* Spec summary */}
        <div className="flex items-center gap-3 mb-4">
          <div className="text-sm">
            <span className="text-muted-foreground">You: </span>
            <span className="font-mono font-medium">{playerDistribution.join(" / ")}</span>
          </div>
          {hasTopComparison && (
            <>
              <span className="text-muted-foreground">vs</span>
              <div className="text-sm">
                <span className="text-muted-foreground">{data.topPlayer?.name ?? "Top"}: </span>
                <span className="font-mono font-medium">{topDistribution.join(" / ")}</span>
              </div>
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
                  <div className="flex items-center gap-3 text-xs font-mono">
                    <span>{player} pts</span>
                    {hasTopComparison && (
                      <span className="text-muted-foreground">vs {top}</span>
                    )}
                  </div>
                </div>
                <div className="flex gap-1 items-center">
                  <div className="flex-1 bar-sm rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gold-from"
                      style={{ width: `${(player / maxPts) * 100}%` }}
                    />
                  </div>
                  {hasTopComparison && (
                    <div className="flex-1 bar-sm rounded-full bg-surface-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-arcane-from"
                        style={{ width: `${(top / maxPts) * 100}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-gold-from inline-block" /> You ({data.playerSpec})
          </span>
          {hasTopComparison && data.topPlayer && (
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-arcane-from inline-block" /> {data.topPlayer.name} ({data.topPlayer.spec})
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
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="text-lg">Talent Build</CardTitle>
              <MatchBadge data={data} />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Compared with {data.topPlayer.name} ({data.topPlayer.spec}), the top-ranked player whose build is closest to yours.
            </p>
            {data.diffs.length > 0 && <TalentDiffTable diffs={data.diffs} />}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Talent Build</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              This log doesn&apos;t record a talent build for this player on this pull.
            </p>
          </CardContent>
        </Card>
      )}

      {consensus && <TalentConsensus data={consensus} />}
    </div>
  );
}
