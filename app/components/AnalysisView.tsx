"use client";

import { useRef, useState, type ReactNode, type Ref } from "react";
import posthog from "@/lib/analytics";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTimeline } from "@/app/analyze/[reportCode]/hooks/useTimeline";
import type { AnalysisSnapshot } from "@/lib/analysis-history";
import { ART } from "@/lib/game-art";
import { PLAYER_SECTIONS, type PlayerSection } from "@/lib/next-action";
import type { Pull } from "@/lib/pull-label";
import { useUrlTabState } from "@/lib/use-url-tab-state";
import type { AnalysisResult } from "@/lib/wcl-types";
import AbilityBreakdown from "./AbilityBreakdown";
import BuffUptimeComparison from "./BuffUptimeComparison";
import CastEfficiency from "./CastEfficiency";
import CastTimeline from "./CastTimeline";
import ComparisonSummary from "./ComparisonSummary";
import DpsComparison from "./DpsComparison";
import GameSlot from "./GameSlot";
import GearComparison from "./GearComparison";
import Hint from "./Hint";
import PlayerPanels from "./PlayerPanels";
import PlayerStage, { type StageRaider } from "./PlayerStage";
import { PanelSkeleton } from "./Skeletons";
import TalentComparison from "./TalentComparison";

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

/**
 * The number on the stage and the one it replaced, so a change of raider or
 * pull can roll from one to the other. It outlives the loading in between.
 */
function useNumberBefore(current: number | undefined): number | null {
  const [seen, setSeen] = useState({ current, before: null as number | null });
  if (current !== undefined && current !== seen.current) {
    setSeen({ current, before: seen.current ?? null });
  }
  return seen.before;
}

export default function AnalysisView({
  raider,
  fight,
  headingRef,
  data,
  previousSnapshot,
  reportCode,
  fightId,
  sourceId,
  loading = false,
  children,
}: {
  raider: StageRaider | null;
  fight: Pull | null;
  headingRef?: Ref<HTMLHeadingElement>;
  data: AnalysisResult | null;
  previousSnapshot?: AnalysisSnapshot | null;
  reportCode: string;
  fightId: number | null;
  sourceId: number | null;
  /** A result is on its way, so its panels are drawn empty. */
  loading?: boolean;
  /** What the stage says while there is no result. */
  children?: ReactNode;
}) {
  const [section, setSection] = useUrlTabState<PlayerSection>("ptab", "damage", PLAYER_SECTIONS);
  const timeline = useTimeline(reportCode, fightId, sourceId, !!data && section === "timeline");
  const detailsRef = useRef<HTMLHeadingElement>(null);
  const numberBefore = useNumberBefore(data?.dps.playerDps);

  const pickSection = (next: PlayerSection) => {
    setSection(next);
    posthog.capture("report_section_opened", { tab: "player", section: next });
  };
  const openSection = (next: PlayerSection) => {
    pickSection(next);
    detailsRef.current?.focus({ preventScroll: true });
    detailsRef.current?.scrollIntoView({ block: "start" });
  };

  const basis = data && comparisonBasis(data);
  const healer = data?.playerRole === "healer";

  return (
    <div className="space-y-5">
      <PlayerStage raider={raider} fight={fight} itemLevel={data?.gear.playerAvgIlvl} headingRef={headingRef}>
        {data ? (
          <ComparisonSummary
            // A new one for each result, so its number and its grade land.
            key={`${fightId}:${sourceId}`}
            data={data}
            previousNumber={numberBefore}
            previousSnapshot={previousSnapshot}
            kill={fight?.kill ?? null}
            reportCode={reportCode}
            fightId={fightId}
            sourceId={sourceId}
            onOpenSection={openSection}
          />
        ) : (
          children
        )}
      </PlayerStage>

      {loading && !data && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <PanelSkeleton rows={4} />
          <PanelSkeleton icons={[ART.casts, ART.flask, ART.enchants, ART.talents]} />
        </div>
      )}

      {data && (
        <>
          <PlayerPanels data={data} previous={previousSnapshot} onOpenSection={openSection} />

          <section aria-labelledby="details-heading" className="space-y-5 pt-10">
            <div className="flex items-center gap-1.5">
              <h3 id="details-heading" ref={detailsRef} tabIndex={-1} className="w-fit rounded-sm text-heading-lg">
                Details
              </h3>
              {basis && <Hint label="Who the top players are">{basis}</Hint>}
            </div>

            <Tabs
              // The timeline sits under the casts, and opens when asked for.
              value={section === "timeline" ? "casts" : section}
              onValueChange={(v) => pickSection(v as PlayerSection)}
              activationMode="manual"
            >
              <TabsList variant="bar" aria-label="Details" className="max-w-2xl">
                {(
                  [
                    ["damage", healer ? "Healing" : "Damage", healer ? ART.healing : ART.damage],
                    ["gear", "Gear", ART.gear],
                    ["talents", "Talents", ART.talents],
                    ["buffs", "Buffs", ART.buffs],
                    ["casts", "Casts", ART.casts],
                  ] as const
                ).map(([value, label, icon]) => (
                  <TabsTrigger key={value} value={value}>
                    <GameSlot icon={icon} />
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value="damage" className="animate-switch space-y-5">
                <DpsComparison
                  data={data.dps}
                  role={data.playerRole}
                  healer={data.healer}
                  previousSnapshot={previousSnapshot}
                />
                <AbilityBreakdown data={data.abilities} gameVersion={data.gameVersion} />
              </TabsContent>

              <TabsContent value="gear" className="animate-switch">
                <GearComparison
                  data={data.gear}
                  popularity={data.gearPopularity}
                  enchants={data.topEnchants}
                  gameVersion={data.gameVersion}
                />
              </TabsContent>

              <TabsContent value="talents" className="animate-switch">
                <TalentComparison data={data.talents} consensus={data.talentConsensus} className={data.playerClass} />
              </TabsContent>

              <TabsContent value="buffs" className="animate-switch">
                <BuffUptimeComparison data={data.buffs} consumables={data.consumables} gameVersion={data.gameVersion} />
              </TabsContent>

              <TabsContent value="casts" className="animate-switch space-y-5">
                <CastEfficiency data={data.casts} gameVersion={data.gameVersion} />
                <CastTimeline
                  open={section === "timeline" || !!timeline.data}
                  onOpen={() => pickSection("timeline")}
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
        </>
      )}
    </div>
  );
}
