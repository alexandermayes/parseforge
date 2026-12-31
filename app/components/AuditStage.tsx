import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { AuditRaider, AuditSummary } from "@/lib/audit-summary";
import { classColor } from "@/lib/constants";
import { ART, classIcon } from "@/lib/game-art";
import { flaskWords, type GameVersionId } from "@/lib/game-versions";
import { cn } from "@/lib/utils";
import GameSlot from "./GameSlot";
import PosterHeading from "./PosterHeading";
import Stage from "./Stage";
import StatHero from "./StatHero";

/** The audit, under its name and the pull it covers. Both are there before the result is. */
export default function AuditStage({ pull, children }: { pull: ReactNode; children: ReactNode }) {
  const nameId = useId();
  return (
    <Stage glow="var(--forge-mid)" aria-labelledby={nameId} className="space-y-8 sm:p-8 lg:p-10">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <PosterHeading id={nameId} className="text-[clamp(1.875rem,5cqi,3.5rem)]">
          Buff &amp; gear audit
        </PosterHeading>
        {pull}
      </div>
      {children}
    </Stage>
  );
}

/** How many raiders have something to fix, with the raid beside it as raid frames. */
export function AuditFinding({
  summary: { raiders, needFixes, noFlask, noFood },
  gameVersion,
  anyKill,
  onShowConsumables,
  onPickRaider,
}: {
  summary: AuditSummary;
  gameVersion: GameVersionId;
  /** The numbers cover several kills, and going without on one is enough to count. */
  anyKill: boolean;
  onShowConsumables: () => void;
  onPickRaider: (sourceId: number) => void;
}) {
  const hasGear = needFixes !== null;
  // With no gear in the log, the flasks are the finding.
  const count = needFixes ?? noFlask;
  const noFlaskText = `without a ${flaskWords(gameVersion)}`;
  const gaps = [
    ...(hasGear ? [{ icon: ART.flask, count: noFlask, text: noFlaskText }] : []),
    { icon: ART.food, count: noFood, text: "without food" },
  ].filter((gap) => gap.count > 0);

  return (
    <div className={cn("grid items-center gap-x-12 gap-y-8", hasGear && "lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]")}>
      <div className="space-y-6">
        <div className="space-y-3">
          <StatHero value={String(count)} unit={`of ${raiders.length}`} className="items-start" />
          <p className="text-xl font-medium text-balance sm:text-2xl">
            {count === 1 ? "raider" : "raiders"} {hasGear ? "with gear to fix" : noFlaskText}
          </p>
        </div>
        {gaps.length > 0 && (
          <div className="space-y-4">
            <ul className="space-y-2.5">
              {gaps.map((gap) => (
                <li key={gap.icon} className="flex items-center gap-3">
                  <GameSlot size="sm" icon={gap.icon} />
                  <span>
                    <span className="font-semibold tabular-nums">{gap.count}</span> {gap.text}
                    {anyKill && " on at least one kill"}
                  </span>
                </li>
              ))}
            </ul>
            <Button variant="outline" onClick={onShowConsumables}>
              See who
            </Button>
          </div>
        )}
      </div>
      {hasGear && <RaidGearFrames raiders={raiders} onPick={onPickRaider} />}
    </div>
  );
}

/** The raid as raid frames: gold with nothing to fix, and a button where there is something. */
function RaidGearFrames({ raiders, onPick }: { raiders: AuditRaider[]; onPick: (sourceId: number) => void }) {
  const layout = "flex min-h-11 w-full items-center gap-2.5 rounded-md px-2 py-1 text-sm";
  return (
    <ul aria-label="Gear to fix" className="-mx-2 grid grid-cols-2 gap-x-1 sm:grid-cols-3">
      {raiders.map(({ sourceId, name, className, toFix }) => {
        const frame = (
          <>
            <GameSlot icon={classIcon(className)} lit={toFix === 0} className="[--slot:2.25rem]" />
            <span className="min-w-0 flex-1 truncate text-left font-medium" style={{ color: classColor(className) }}>
              {name}
            </span>
            {toFix > 0 && <span className="font-semibold text-status-bad tabular-nums">{toFix}</span>}
            <span className="sr-only">{toFix > 0 ? " to fix" : ": nothing to fix"}</span>
          </>
        );
        return (
          <li key={sourceId} className="min-w-0">
            {toFix > 0 ? (
              <button
                type="button"
                onClick={() => onPick(sourceId)}
                className={cn(layout, "cursor-pointer hover:bg-surface-2")}
              >
                {frame}
              </button>
            ) : (
              <span className={layout}>{frame}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
