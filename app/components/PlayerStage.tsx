import { useId, type ReactNode, type Ref } from "react";
import { classColor } from "@/lib/constants";
import { classIcon } from "@/lib/game-art";
import type { Pull } from "@/lib/pull-label";
import { spacedName } from "@/lib/utils";
import GameSlot from "./GameSlot";
import PosterHeading from "./PosterHeading";
import Stage from "./Stage";
import StagePull from "./StagePull";

export interface StageRaider {
  name: string;
  /** The class as Warcraft Logs writes it: "Hunter". */
  type: string;
  /** Class and spec together: "Hunter-BeastMastery". */
  icon?: string;
}

/** "Hunter-BeastMastery" -> "Beast Mastery Hunter". */
function specName({ type, icon }: StageRaider): string {
  const spec = icon?.split("-")[1];
  return spec ? `${spacedName(spec)} ${spacedName(type)}` : spacedName(type);
}

/**
 * A raider's result, under their name. The name, the class and the boss are
 * known before the result is, so they are here from the start and only what is
 * inside changes.
 */
export default function PlayerStage({
  raider,
  fight,
  itemLevel,
  headingRef,
  children,
}: {
  raider: StageRaider | null;
  fight: Pull | null;
  /** Average item level, once the result is in. 0 when the log has none. */
  itemLevel?: number;
  headingRef?: Ref<HTMLHeadingElement>;
  children: ReactNode;
}) {
  const nameId = useId();
  const color = raider ? classColor(raider.type) : undefined;

  return (
    <Stage glow={color} aria-labelledby={nameId} className="space-y-8 sm:p-8 lg:space-y-7 lg:p-10">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <div className="flex min-w-0 items-center gap-4">
          {raider && <GameSlot icon={classIcon(raider.type)} className="[--slot:3.25rem] sm:[--slot:4.25rem]" />}
          <div className="min-w-0 space-y-1.5">
            <PosterHeading
              id={nameId}
              ref={headingRef}
              tabIndex={-1}
              className="rounded-sm text-[clamp(1.875rem,5cqi,3.5rem)] break-words"
            >
              <span style={{ color }}>{raider?.name ?? "Raider"}</span>
            </PosterHeading>
            {raider && (
              <p className="text-stage-muted">
                {specName(raider)}
                {!!itemLevel && <span className="tabular-nums"> &middot; ilvl {itemLevel}</span>}
              </p>
            )}
          </div>
        </div>
        {fight && <StagePull fight={fight} />}
      </div>
      {children}
    </Stage>
  );
}
