import type { CSSProperties, ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { classColor } from "@/lib/constants";
import { classIcon } from "@/lib/game-art";
import { cn, spacedName } from "@/lib/utils";
import GameSlot from "./GameSlot";
import PosterHeading from "./PosterHeading";
import Stage from "./Stage";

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
const places = ({ raiders, size = 10 }: RaidersProps): readonly (KnownRaider | null)[] =>
  raiders?.length ? raiders : range(size).map(() => null);

/** One light crosses everything inside. It is a picture, so a screen reader skips it: say what is loading beside it. */
export function SkeletonGroup({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div aria-hidden className={cn("skeleton-group", className)}>
      {children}
    </div>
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
      <PosterHeading as="p" className="text-[clamp(1.75rem,3vw,2.5rem)]">
        Roster
      </PosterHeading>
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

/** A stage before anything is known about it, not even its name. `children` says what is loading. */
export function StageSkeleton({ children }: { children: ReactNode }) {
  return (
    <Stage className="space-y-8 sm:p-8 lg:p-10">
      <SkeletonGroup className="flex h-16 items-center gap-6 sm:h-22">
        <Skeleton className="h-16 w-24 shrink-0 sm:h-20 sm:w-32" />
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-8 w-72 max-w-full sm:h-10" />
          <Skeleton className="h-4 w-40 max-w-full" />
        </div>
      </SkeletonGroup>
      <div className="flex min-h-80 items-center max-sm:items-start">{children}</div>
    </Stage>
  );
}
