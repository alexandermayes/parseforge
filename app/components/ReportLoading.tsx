import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AUDIT_SECTION, AUDIT_SECTIONS } from "@/lib/audit-sections";
import { ART } from "@/lib/game-art";
import { LOADING_NOTES } from "@/lib/loading-notes";
import type { Pull } from "@/lib/pull-label";
import type { ReportSelection } from "@/lib/report-url";
import { cn } from "@/lib/utils";
import AuditStage from "./AuditStage";
import BentoPanel from "./BentoPanel";
import ForgeLoading from "./ForgeLoading";
import RaidStage from "./RaidStage";
import {
  type KnownRaider,
  PanelSkeleton,
  PlayerStageLoading,
  PlayerStageSkeleton,
  RAID_FACTS,
  RaiderGridSkeleton,
  RaidFramesSkeleton,
  RaidStageLoading,
  RaidStageSkeleton,
  RosterSkeleton,
  SectionBarSkeleton,
  SkeletonText,
  StagePullSkeleton,
  TalkSkeleton,
} from "./Skeletons";

/**
 * The four screens a report can open on. Each has one layout while it loads, and
 * these draw it: first with nothing known, then with the boss and the raiders the
 * report names, then the result takes its place. Nothing moves in between,
 * because every step is the same boxes with more of them filled in.
 */
export type LoadingScreen = "raid" | "player" | "picker" | "cla";

/** The screen a link opens on, as far as its address says. */
export function loadingScreen({ tab, source }: Pick<ReportSelection, "tab" | "source">): LoadingScreen {
  if (tab === "player") return source === null ? "picker" : "player";
  return tab;
}

interface Raid {
  /** Who was in the pull, once that is known. */
  raiders?: readonly KnownRaider[];
  /** How many places to keep for them until then. */
  size?: number;
}

/** The raid, from its stage down to the roster. `children` is the loader. */
export function RaidLoading({
  fight,
  raiders,
  size,
  children,
}: Raid & { /** The pull, once the report has named it. */ fight?: Pull | null; children: ReactNode }) {
  const body = <RaidStageLoading>{children}</RaidStageLoading>;
  return (
    <div className="space-y-5">
      {fight ? (
        // Who was there comes with the raid, and has its room already.
        <RaidStage fight={fight} facts={<SkeletonText chars={RAID_FACTS} />}>
          {body}
        </RaidStage>
      ) : (
        <RaidStageSkeleton>{body}</RaidStageSkeleton>
      )}
      <TalkSkeleton />
      {/* Who was there is known before how they did. */}
      <RosterSkeleton raiders={raiders} size={size} />
    </div>
  );
}

/** Everyone to pick from. `children` is the loader. */
export function PickerLoading({ raiders, size, children }: Raid & { children: ReactNode }) {
  return (
    <BentoPanel title="Pick a raider">
      <div className="space-y-8 pt-3">
        {children}
        <RaiderGridSkeleton raiders={raiders} size={size} />
      </div>
    </BentoPanel>
  );
}

/** What the audit's stage holds while it loads: laid out as `AuditFinding` is, with every raider in their place. */
export function AuditStageLoading({ raiders, size, children }: Raid & { children: ReactNode }) {
  return (
    <div className="grid min-h-80 items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      {/* On a phone the count and what it counts are stacked, and about this tall. */}
      <div className="max-lg:min-h-70">{children}</div>
      <RaidFramesSkeleton raiders={raiders} size={size} />
    </div>
  );
}

const SECTIONS = AUDIT_SECTIONS.map((key) => AUDIT_SECTION[key]);

/** Under the audit's stage: its action bar, and the section it opens on. */
export function AuditSectionsSkeleton() {
  return (
    <div className="flex flex-col gap-5 pt-5">
      <SectionBarSkeleton sections={SECTIONS} className="max-w-2xl" />
      {/* Consumables, the section it opens on, is two panels side by side. */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <PanelSkeleton rows={4} />
        <PanelSkeleton rows={4} />
      </div>
    </div>
  );
}

/** The two panels under a raider's stage. */
export function PlayerPanelsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <PanelSkeleton rows={5} />
      <PanelSkeleton icons={[ART.casts, ART.flask, ART.enchants, ART.talents]} />
    </div>
  );
}

/** A screen before the report has said which bosses and raiders it has. */
export function ScreenLoading({ screen }: { screen: LoadingScreen }) {
  const loader = (className?: string) => (
    <ForgeLoading notes={LOADING_NOTES.report} slow="Still working. Big logs take a while." className={className}>
      Opening the log.
    </ForgeLoading>
  );

  if (screen === "picker") return <PickerLoading>{loader()}</PickerLoading>;
  if (screen === "player") {
    return (
      <div className="space-y-5">
        <PlayerStageSkeleton>
          <PlayerStageLoading>{loader()}</PlayerStageLoading>
        </PlayerStageSkeleton>
        <PlayerPanelsSkeleton />
      </div>
    );
  }
  if (screen === "cla") {
    return (
      <div className="space-y-5">
        <AuditStage pull={<StagePullSkeleton />}>
          <AuditStageLoading>{loader("lg:flex-col lg:items-start")}</AuditStageLoading>
        </AuditStage>
        <AuditSectionsSkeleton />
      </div>
    );
  }
  return <RaidLoading>{loader()}</RaidLoading>;
}

const TABS: { tab: ReportSelection["tab"]; label: string }[] = [
  { tab: "raid", label: "Raid" },
  { tab: "player", label: "Player" },
  { tab: "cla", label: "Buff & gear audit" },
];

/**
 * A report while the server is still asking Warcraft Logs for it. Everything sits
 * where `AnalyzeClient` puts it, so the report arrives without a jump. No ads
 * here: AdSense doesn't allow them on a loading screen.
 */
export default function ReportLoading({
  tab = "raid",
  source = null,
}: Partial<Pick<ReportSelection, "tab" | "source">>) {
  const screen = loadingScreen({ tab, source });
  return (
    // As tall as the window at least, so the foot of the page isn't in view and then pushed out of it.
    <main className="min-h-svh space-y-3 py-4 sm:space-y-4 sm:py-5">
      <div aria-hidden className="space-y-1">
        <div className="flex h-9 items-start">
          <Skeleton className="h-7 w-64 max-w-full" />
        </div>
        <Skeleton className="h-5 w-48" />
      </div>
      <div className="flex flex-col gap-4 sm:gap-5">
        <div
          aria-hidden
          className="flex text-sm max-lg:flex-col max-lg:gap-4 sm:max-lg:gap-5 lg:h-15 lg:justify-between lg:gap-8 lg:border-b lg:border-border"
        >
          <div className="flex shrink-0 gap-1 max-lg:border-b max-lg:border-border">
            {TABS.map(({ tab: each, label }) => (
              <span
                key={each}
                // The tab the link opens is marked as the bar marks it.
                data-state={each === tab ? "active" : undefined}
                className={cn(
                  "-mb-px inline-flex h-11 items-center border-b-2 border-transparent px-3 font-medium whitespace-nowrap text-muted-foreground lg:h-full",
                  each === tab && "border-primary text-foreground",
                )}
              >
                {label}
              </span>
            ))}
          </div>
          <div className="flex h-15 items-center max-lg:-mt-3 lg:w-full lg:max-w-3xl lg:justify-end">
            <Skeleton className="h-11 w-full lg:max-w-sm" />
          </div>
        </div>
        <ScreenLoading screen={screen} />
      </div>
    </main>
  );
}
