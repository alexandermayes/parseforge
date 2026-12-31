import type { ReactNode } from "react";
import { iconName } from "@/lib/game-art";
import ComparisonBar from "./ComparisonBar";
import GameSlot from "./GameSlot";

/** The two columns a long list of comparisons falls into. */
export const COMPARISON_LIST = "grid grid-cols-1 gap-x-12 gap-y-5 lg:grid-cols-2";

/**
 * One ability, buff or talent tree: its icon, its name, and you against top
 * players as a pair of bars.
 */
export default function ComparisonRow({
  icon,
  name,
  you,
  them,
  max = 100,
  unit = "%",
  dim = false,
}: {
  /** The icon's name, with or without ".jpg". */
  icon: string;
  /** Usually a `SpellLink` with its own icon off. */
  name: ReactNode;
  you: number;
  them: number | null;
  /** What a full bar stands for. */
  max?: number;
  unit?: string;
  /** Greys the icon out: the raider doesn't have it. */
  dim?: boolean;
}) {
  return (
    <li className="flex min-w-0 items-center gap-3">
      <GameSlot icon={iconName(icon)} dim={dim} />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <div className="min-w-0 text-sm font-medium">{name}</div>
          <p className="shrink-0 tabular-nums">
            <span className="sr-only">You </span>
            <span className="font-semibold">
              {you}
              {unit}
            </span>
            {them !== null && (
              <span className="text-sm text-muted-foreground">
                {" "}
                vs {them}
                {unit}
              </span>
            )}
          </p>
        </div>
        <div className="space-y-0.5">
          <ComparisonBar kind="you" percent={(you / max) * 100} className="h-1.5" />
          {them !== null && <ComparisonBar kind="them" percent={(them / max) * 100} className="h-1.5" />}
        </div>
      </div>
    </li>
  );
}
