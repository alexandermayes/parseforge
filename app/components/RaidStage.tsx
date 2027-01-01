import { useId, type ReactNode } from "react";
import { outcomeText, type Pull } from "@/lib/pull-label";
import { cn, formatFightTime } from "@/lib/utils";
import BossPortrait from "./BossPortrait";
import PosterHeading from "./PosterHeading";
import Stage from "./Stage";

/**
 * A pull, under its boss. A kill is lit in gold. The boss and the outcome are in
 * the report already, so they are here before anything about the raid is.
 */
export default function RaidStage({
  fight,
  facts,
  children,
}: {
  fight: Omit<Pull, "id">;
  /** What else to say about the pull, after how it went. A placeholder while that loads. */
  facts?: ReactNode;
  children?: ReactNode;
}) {
  const nameId = useId();
  return (
    <Stage
      glow={fight.kill ? "var(--forge-mid)" : undefined}
      aria-labelledby={nameId}
      className="space-y-8 sm:p-8 lg:p-10"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <BossPortrait boss={fight} className="[--portrait:8rem] sm:[--portrait:11rem]" />
        <div className="min-w-0 space-y-2">
          <PosterHeading id={nameId} className="text-[clamp(1.875rem,5cqi,3.5rem)] break-words">
            {fight.name}
          </PosterHeading>
          <p className="text-stage-muted tabular-nums">
            <span className={cn("font-medium", fight.kill ? "text-status-good" : "text-stage-foreground")}>
              {outcomeText(fight)}
            </span>{" "}
            &middot; {formatFightTime(fight.duration)}
            {facts && <> &middot; {facts}</>}
          </p>
        </div>
      </div>
      {children}
    </Stage>
  );
}
