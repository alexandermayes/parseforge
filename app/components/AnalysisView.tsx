"use client";

import { useRef, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AnalysisResult } from "@/lib/wcl-types";
import type { AnalysisSnapshot } from "@/lib/analysis-history";
import { PLAYER_SECTIONS, type PlayerSection } from "@/lib/next-action";
import { useUrlTabState } from "@/lib/use-url-tab-state";
import DpsComparison from "./DpsComparison";
import GearComparison from "./GearComparison";
import TalentComparison from "./TalentComparison";
import BuffUptimeComparison from "./BuffUptimeComparison";
import CastEfficiency from "./CastEfficiency";
import AbilityBreakdown from "./AbilityBreakdown";
import AbilityPriorityHeatmap from "./AbilityPriorityHeatmap";
import ComparisonSummary from "./ComparisonSummary";
import CastTimeline from "./CastTimeline";
import Hint from "./Hint";
import { useTimeline } from "@/app/analyze/[reportCode]/hooks/useTimeline";

export function AnalysisLoading({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-5">
      {children}
      <div aria-hidden className="space-y-5">
        <Skeleton className="h-56" />
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    </div>
  );
}

/** Who the buff, cast and ability sections are averaged over. */
function comparisonBasis(data: AnalysisResult): string | null {
  if (data.topPlayersCount > 1) {
    return `Buffs, casts and abilities are averaged over ${data.topPlayersCount} top-ranked players: ${data.topPlayerNames.join(", ")}.`;
  }
  if (data.topPlayersCount === 1) {
    return `Buffs, casts and abilities are compared with ${data.topPlayerName}, a top-ranked player.`;
  }
  return null;
}

export default function AnalysisView({
  data,
  previousSnapshot,
  kill,
  reportCode,
  fightId,
  sourceId,
}: {
  data: AnalysisResult;
  previousSnapshot?: AnalysisSnapshot | null;
  kill: boolean | null;
  reportCode: string;
  fightId: number | null;
  sourceId: number | null;
}) {
  const [section, setSection] = useUrlTabState<PlayerSection>("ptab", "dps", PLAYER_SECTIONS);
  const timeline = useTimeline(reportCode, fightId, sourceId, section === "timeline");
  const detailsRef = useRef<HTMLHeadingElement>(null);

  const openSection = (next: PlayerSection) => {
    setSection(next);
    detailsRef.current?.focus({ preventScroll: true });
    detailsRef.current?.scrollIntoView({ block: "start" });
  };

  const basis = comparisonBasis(data);

  return (
    <div className="space-y-6">
      <ComparisonSummary
        data={data}
        previousSnapshot={previousSnapshot}
        kill={kill}
        reportCode={reportCode}
        fightId={fightId}
        sourceId={sourceId}
        onOpenSection={openSection}
      />

      <section aria-labelledby="details-heading" className="space-y-3">
        <div className="flex items-center gap-1">
          <h3 id="details-heading" ref={detailsRef} tabIndex={-1} className="w-fit rounded-sm text-heading">
            Details
          </h3>
          {basis && <Hint label="Who the top players are">{basis}</Hint>}
        </div>

        <Tabs value={section} onValueChange={(v) => setSection(v as PlayerSection)} activationMode="manual">
          <TabsList variant="section" aria-label="Sections">
            <TabsTrigger value="dps">{data.playerRole === "healer" ? "HPS" : "DPS"}</TabsTrigger>
            <TabsTrigger value="abilities">Abilities</TabsTrigger>
            <TabsTrigger value="gear">Gear</TabsTrigger>
            <TabsTrigger value="talents">Talents</TabsTrigger>
            <TabsTrigger value="buffs">Buffs</TabsTrigger>
            <TabsTrigger value="casts">Casts</TabsTrigger>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
          </TabsList>

          <TabsContent value="dps">
            <DpsComparison
              data={data.dps}
              role={data.playerRole}
              healer={data.healer}
              previousSnapshot={previousSnapshot}
            />
          </TabsContent>

          <TabsContent value="abilities" className="space-y-4">
            <AbilityBreakdown data={data.abilities} gameVersion={data.gameVersion} />
            {data.abilityPriority.length > 0 && (
              <AbilityPriorityHeatmap data={data.abilityPriority} gameVersion={data.gameVersion} />
            )}
          </TabsContent>

          <TabsContent value="gear">
            <GearComparison data={data.gear} popularity={data.gearPopularity} gameVersion={data.gameVersion} />
          </TabsContent>

          <TabsContent value="talents">
            <TalentComparison data={data.talents} consensus={data.talentConsensus} />
          </TabsContent>

          <TabsContent value="buffs">
            <BuffUptimeComparison data={data.buffs} consumables={data.consumables} gameVersion={data.gameVersion} />
          </TabsContent>

          <TabsContent value="casts">
            <CastEfficiency data={data.casts} gameVersion={data.gameVersion} />
          </TabsContent>

          <TabsContent value="timeline">
            <CastTimeline
              result={timeline.data}
              loading={timeline.loading}
              error={timeline.error}
              onRetry={timeline.run}
              gameVersion={data.gameVersion}
              onFilterToggle={timeline.captureFilterUsed}
            />
          </TabsContent>
        </Tabs>
      </section>
    </div>
  );
}
