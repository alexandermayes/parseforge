import type { CSSProperties, ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { classColor } from "@/lib/constants";
import { ART, classIcon } from "@/lib/game-art";
import { cn, spacedName } from "@/lib/utils";
import GameSlot from "./GameSlot";
import PosterHeading from "./PosterHeading";
import Stage from "./Stage";

/** The size of a stage's name, as `RaidStage` and `PlayerStage` set it. */
const STAGE_NAME = "text-[clamp(1.875rem,5cqi,3.5rem)]";

/** A raider as the report knows them, before anything about the pull is loaded. */
export interface KnownRaider {
  id: number;
  name: string;
  /** The class: "Hunter". */
  type: string;
  /** Class and spec: "Hunter-BeastMastery". */
  icon?: string;
}

/** Different lengths, so a list of them reads as text. */
const WIDTHS = ["w-24", "w-32", "w-20", "w-28", "w-36"];
const width = (i: number) => WIDTHS[i % WIDTHS.length];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Places to keep before the report has said how big the raid was: a full 25, the most a skeleton draws. */
const UNKNOWN_RAID = 25;

interface RaidersProps {
  /** Who was in the pull, once that is known. */
  raiders?: readonly KnownRaider[];
  /** How many places to keep for them until then. */
  size?: number;
}

/**
 * One place per raider: theirs if the raid is known, an empty one if it isn't yet.
 * Key by the place, not the raider, or React moves the rows when the names arrive.
 */
const places = ({ raiders, size = UNKNOWN_RAID }: RaidersProps): readonly (KnownRaider | null)[] =>
  raiders?.length ? raiders : range(size).map(() => null);

/** One light crosses everything inside. It is a picture, so a screen reader skips it: say what is loading beside it. */
export function SkeletonGroup({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div aria-hidden className={cn("skeleton-group", className)}>
      {children}
    </div>
  );
}

/**
 * A line of text that isn't known yet. It goes inside the element the text will
 * be in, and takes that element's line height, so the line is as tall before the
 * words arrive as after. `chars` is about how long the words will be.
 */
export function SkeletonText({ chars, className }: { chars: number; className?: string }) {
  return (
    <span
      aria-hidden
      data-slot="skeleton"
      // Cut in from the top and bottom, or two lines of it would touch.
      className={cn(
        "inline-block max-w-full animate-shimmer align-top select-none [clip-path:inset(0.2em_0_round_0.35em)]",
        className,
      )}
      style={{ width: `${chars}ch` }}
    >
      &nbsp;
    </span>
  );
}

/** A `BentoPanel` of rows, each with its icon. */
export function PanelSkeleton({ rows = 3, icons, className }: { rows?: number; icons?: string[]; className?: string }) {
  return (
    <SkeletonGroup className={cn("panel space-y-6", className)}>
      <Skeleton className="h-8 w-48 max-w-full" />
      <div className="-my-3.5 divide-y divide-border">
        {range(icons?.length ?? rows).map((i) => (
          <div key={i} className="flex items-center gap-4 py-3.5">
            {icons ? <GameSlot icon={icons[i]} dim /> : <Skeleton className="size-11 shrink-0" />}
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className={cn("h-4 max-w-full", width(i))} />
              <Skeleton className="h-3.5 w-48 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}

const ROSTER_FIGURES = range(6);

/** The roster, with the names the report already has and nothing about how they did. */
export function RosterSkeleton(props: RaidersProps) {
  return (
    <SkeletonGroup className="space-y-4 pt-8">
      {/* Both lines are known, so they are the real ones. */}
      <div className="space-y-1.5">
        <PosterHeading as="p" className="text-[clamp(1.75rem,3vw,2.5rem)]">
          Roster
        </PosterHeading>
        <p className="text-muted-foreground">Pick a raider to see their fixes.</p>
      </div>
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface-1">
        <div className="h-10 bg-surface-2" />
        {places(props).map((raider, i) => (
          <div key={i} className="flex h-13 items-center gap-6 px-3">
            <div className="flex w-40 shrink-0 items-center gap-2.5 sm:w-64">
              {raider ? (
                <>
                  <GameSlot size="sm" icon={classIcon(raider.type)} />
                  <span className="truncate text-sm font-medium" style={{ color: classColor(raider.type) }}>
                    {raider.name}
                  </span>
                </>
              ) : (
                <>
                  <Skeleton className="size-7 shrink-0" />
                  <Skeleton className={cn("h-4", width(i))} />
                </>
              )}
            </div>
            <div className="flex flex-1 justify-between gap-6 overflow-hidden">
              {ROSTER_FIGURES.map((n) => (
                <Skeleton key={n} className={cn("h-4 w-12 shrink-0", n > 1 && "max-sm:hidden")} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}

function specName(raider: KnownRaider): string {
  const spec = raider.icon?.split("-")[1];
  return spec ? `${spacedName(spec)} ${spacedName(raider.type)}` : spacedName(raider.type);
}

/** Everyone to pick from, before their numbers are in. */
export function RaiderGridSkeleton(props: RaidersProps) {
  return (
    <SkeletonGroup className="-mx-3 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
      {places(props).map((raider, i) => (
        <div key={i} className="flex items-center gap-3 p-3">
          {raider ? <GameSlot icon={classIcon(raider.type)} /> : <Skeleton className="size-11 shrink-0" />}
          <div className="min-w-0 flex-1">
            <div className="flex h-6 items-center justify-between gap-3">
              {raider ? (
                <span className="truncate font-medium" style={{ color: classColor(raider.type) }}>
                  {raider.name}
                </span>
              ) : (
                <Skeleton className={cn("h-4", width(i))} />
              )}
              <Skeleton className="h-4 w-16 shrink-0" />
            </div>
            {raider ? (
              <span className="block truncate text-sm text-muted-foreground">{specName(raider)}</span>
            ) : (
              <Skeleton className="mt-1.5 h-3.5 w-36" />
            )}
          </div>
        </div>
      ))}
    </SkeletonGroup>
  );
}

/** The raid as raid frames, each on cooldown while its raider is looked over. */
export function RaidFramesSkeleton(props: RaidersProps) {
  return (
    <div aria-hidden className="-mx-2 grid grid-cols-2 gap-x-1 sm:grid-cols-3">
      {places(props).map((raider, i) => (
        <span
          key={i}
          className="flex min-h-11 min-w-0 items-center gap-2.5 px-2 py-1 text-sm"
          // Each a step behind the one before it, so the check runs through the raid.
          style={{ "--cooldown-delay": `${(i % 14) * -100}ms` } as CSSProperties}
        >
          {raider ? (
            <>
              <GameSlot icon={classIcon(raider.type)} cooldown className="[--slot:2.25rem]" />
              <span className="min-w-0 flex-1 truncate font-medium" style={{ color: classColor(raider.type) }}>
                {raider.name}
              </span>
            </>
          ) : (
            <>
              <Skeleton className="size-9 shrink-0" />
              <Skeleton className="h-4 w-24 min-w-0" />
            </>
          )}
        </span>
      ))}
    </div>
  );
}

/** About as long as "2 tanks, 5 healers, 6 casters, 7 physical DPS". */
export const RAID_FACTS = 30;

/** `StagePull` before the report has said which pull it is. */
export function StagePullSkeleton() {
  return (
    <SkeletonGroup className="flex items-center gap-3 sm:flex-row-reverse sm:text-right">
      {/* The portrait's shape: twice as wide as it is tall. */}
      <Skeleton className="h-12 w-24 shrink-0 sm:h-18 sm:w-36" />
      <div>
        <p className="font-medium">
          <SkeletonText chars={16} />
        </p>
        <p className="text-sm">
          <SkeletonText chars={11} />
        </p>
      </div>
    </SkeletonGroup>
  );
}

/** `RaidStage` before the report has named the boss. `children` is what the stage holds while it loads. */
export function RaidStageSkeleton({ children }: { children: ReactNode }) {
  return (
    <Stage className="space-y-8 sm:p-8 lg:p-10">
      <SkeletonGroup className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Skeleton className="size-16 shrink-0" />
        <div className="min-w-0 space-y-2">
          <PosterHeading as="p" className={STAGE_NAME}>
            <SkeletonText chars={13} />
            {/* Most bosses' names take two lines on a phone. */}
            <SkeletonText chars={8} className="block sm:hidden" />
          </PosterHeading>
          {/* How it went, then who was there: two pieces, so a phone breaks the line where the words will. */}
          <p>
            <SkeletonText chars={11} /> <SkeletonText chars={RAID_FACTS} />
          </p>
        </div>
      </SkeletonGroup>
      {children}
    </Stage>
  );
}

/** `PlayerStage` before the report has named the raider. */
export function PlayerStageSkeleton({ children }: { children: ReactNode }) {
  return (
    <Stage className="space-y-8 sm:p-8 lg:space-y-7 lg:p-10">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <SkeletonGroup className="flex min-w-0 items-center gap-4">
          <Skeleton className="size-13 shrink-0 sm:size-17" />
          <div className="min-w-0 space-y-1.5">
            <PosterHeading as="p" className={STAGE_NAME}>
              <SkeletonText chars={8} />
            </PosterHeading>
            <p>
              <SkeletonText chars={18} />
            </p>
          </div>
        </SkeletonGroup>
        <StagePullSkeleton />
      </div>
      {children}
    </Stage>
  );
}

/** One award: its icon, its name, who won it and the number. */
function AwardSkeleton({ i }: { i: number }) {
  return (
    <div className="flex items-start gap-4">
      <Skeleton className="size-14 shrink-0" />
      <div className="min-w-0">
        <p>
          <SkeletonText chars={12 + (i % 3) * 3} />
        </p>
        <p>
          <SkeletonText chars={16 - (i % 2) * 4} />
        </p>
        <p className="text-sm">
          <SkeletonText chars={9} />
        </p>
      </div>
    </div>
  );
}

const JUMP_LINKS = [6, 17, 7, 9];

/**
 * What the raid's stage holds while it loads, laid out as the awards will be: the
 * loader where the list goes, the share card beside it, the links under them. The
 * stage is then as tall before the raid arrives as after. `children` is the loader.
 */
export function RaidStageLoading({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-6">
          <div className="flex items-center max-sm:items-start sm:min-h-76">{children}</div>
          {/* On a phone the awards are one long column, so some of it is drawn. */}
          <SkeletonGroup className="space-y-6 sm:hidden">
            {range(5).map((i) => (
              <AwardSkeleton key={i} i={i} />
            ))}
          </SkeletonGroup>
        </div>
        <SkeletonGroup className="flex flex-col items-start gap-4">
          <div className="w-full max-w-md space-y-2">
            <Skeleton className="aspect-1200/630 w-full" />
            <p className="text-sm">
              <SkeletonText chars={14} />
            </p>
          </div>
          <Skeleton className="h-9 w-44" />
        </SkeletonGroup>
      </div>
      <SkeletonGroup className="flex flex-wrap gap-x-6 border-t border-border pt-4 text-sm">
        {JUMP_LINKS.map((chars) => (
          <span key={chars} className="inline-flex min-h-11 items-center">
            <SkeletonText chars={chars} />
          </span>
        ))}
      </SkeletonGroup>
    </>
  );
}

/** How many things each of the three is missing: not the same for all, as it never is. */
const TALK_ROWS = [2, 3, 1];

/**
 * What a raider's stage holds while it loads, laid out as the result will be: the
 * loader where the number goes, the fix beside it, the share buttons under them.
 * `children` is the loader.
 */
export function PlayerStageLoading({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-h-80 items-center max-sm:items-start lg:min-h-75">{children}</div>
        <SkeletonGroup className="flex flex-col items-start gap-4 border-border max-lg:border-t max-lg:pt-8 lg:justify-center lg:border-l lg:pl-10">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 shrink-0" />
            <p className="font-semibold">
              <SkeletonText chars={12} />
            </p>
          </div>
          <p className="text-2xl leading-tight font-semibold sm:text-3xl sm:leading-tight">
            <SkeletonText chars={17} />
            <br />
            <SkeletonText chars={12} />
          </p>
          <p className="leading-relaxed">
            <SkeletonText chars={28} />
          </p>
          <Skeleton className="h-9 w-28" />
        </SkeletonGroup>
      </div>
      <SkeletonGroup className="flex flex-wrap items-center gap-2 border-t border-border pt-6">
        <Skeleton className="h-9 w-36" />
        <Skeleton className="h-9 w-40" />
      </SkeletonGroup>
    </>
  );
}

/** An action bar before its sections can be opened: the icons and the names are known, so they are real. */
export function SectionBarSkeleton({
  sections,
  className,
}: {
  sections: readonly { icon: string; label: string }[];
  className?: string;
}) {
  return (
    <div aria-hidden className={cn("grid auto-cols-fr grid-flow-col gap-1", className)}>
      {sections.map(({ icon, label }) => (
        <span
          key={label}
          className="flex flex-col items-center gap-1.5 py-2 text-center text-xs leading-tight font-medium text-muted-foreground sm:text-sm"
        >
          <GameSlot icon={icon} dim />
          {label}
        </span>
      ))}
    </div>
  );
}

/** `TalkToThese`: three raiders, what each was missing, and the way to their fixes. */
export function TalkSkeleton() {
  return (
    <SkeletonGroup className="panel flex flex-col gap-6">
      <p className="type-panel">
        <SkeletonText chars={13} />
      </p>
      <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-3">
        {range(3).map((i) => (
          <div
            key={i}
            className="flex flex-col items-start gap-4 max-md:border-t max-md:border-border max-md:pt-6 max-md:first:border-0 max-md:first:pt-0"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="size-13 shrink-0" />
              <div>
                <p className="text-xl font-semibold">
                  <SkeletonText chars={9 + i * 2} />
                </p>
                <p className="text-sm">
                  <SkeletonText chars={17} />
                </p>
              </div>
            </div>
            <div className="space-y-2">
              {range(TALK_ROWS[i]).map((row) => (
                <div key={row} className="flex items-center gap-2.5">
                  <Skeleton className="size-7 shrink-0" />
                  <SkeletonText chars={14 + row * 4} />
                </div>
              ))}
            </div>
            <Skeleton className="h-9 w-32" />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}

/**
 * `RaidNightStage` before Warcraft Logs has said when the guild last raided.
 * `children` is the loader, where the bosses will be.
 */
export function RaidNightStageSkeleton({ children }: { children: ReactNode }) {
  return (
    <Stage className="space-y-8 sm:p-8 lg:p-10">
      <SkeletonGroup className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
        <div className="min-w-0 space-y-3">
          <p>
            <SkeletonText chars={34} />
          </p>
          <PosterHeading as="p" className={STAGE_NAME}>
            <SkeletonText chars={12} />
          </PosterHeading>
          <p>
            <SkeletonText chars={30} />
          </p>
        </div>
        <Skeleton className="h-12 w-36" />
      </SkeletonGroup>
      {/* As tall as six bosses are, in as many columns as fit. */}
      <div className="flex items-center max-sm:min-h-86 max-sm:items-start sm:max-lg:min-h-41 lg:h-26">{children}</div>
    </Stage>
  );
}

/** `RaidNightList`: the nights before that one, each with the log to open. */
export function RaidNightListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <SkeletonGroup className="panel flex flex-col gap-6">
      <p className="type-panel">
        <SkeletonText chars={12} />
      </p>
      <div className="divide-y divide-border">
        {range(rows).map((i) => (
          <div
            key={i}
            className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-5"
          >
            <GameSlot icon={ART.kills} dim />
            <div className="min-w-0 space-y-1">
              <p className="font-medium">
                <SkeletonText chars={24 + (i % 3) * 4} />
              </p>
              <p className="text-sm">
                <SkeletonText chars={22} />
              </p>
            </div>
            <Skeleton className="col-start-2 h-9 w-24 justify-self-start sm:col-start-auto" />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}
