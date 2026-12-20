import type { ReactNode } from "react";
import { Check, X } from "lucide-react";
import type { DEMO_AUDIT } from "@/lib/demo-audit";
import GameSlot from "./GameSlot";
import Stage from "./Stage";
import StatHero from "./StatHero";

/**
 * Opens a landing page on something ParseForge found in real logs: the count,
 * what it counts, and a picture of it. `source` says which logs.
 */
export default function FindingStage({
  label,
  value,
  unit,
  finding,
  source,
  picture,
  children,
}: {
  /** Names the stage for a screen reader. */
  label: string;
  value: string;
  unit: string;
  finding: string;
  source: string;
  picture: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Stage aria-label={label}>
      <div className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="space-y-6">
          <div className="space-y-3">
            {/* The unit is wider than the number here, so both start at the left. */}
            <StatHero value={value} unit={unit} className="items-start" />
            <p className="text-xl font-medium text-balance sm:text-2xl">{finding}</p>
            <p className="text-sm text-stage-muted">{source}</p>
          </div>
          {children}
        </div>
        {picture}
      </div>
    </Stage>
  );
}

/** The raid as raid frames: a slot per raider, gold once nothing is missing. */
export function RaidFrames({ raid }: { raid: (typeof DEMO_AUDIT)["raid"] }) {
  return (
    <div className="space-y-5">
      <ul className="grid grid-cols-5 gap-x-2 gap-y-4 sm:gap-x-3">
        {raid.map(({ className, missing }, i) => (
          <li key={i} className="flex flex-col items-center gap-1.5 sm:flex-row sm:gap-2.5">
            <GameSlot
              icon={`classicon_${className.toLowerCase()}`}
              size="bar"
              lit={missing === 0}
              className="sm:[--slot:3.25rem]"
            />
            <span aria-hidden className="text-lg leading-none font-semibold tabular-nums">
              {missing > 0 ? (
                <span className="text-status-bad">{missing}</span>
              ) : (
                <Check strokeWidth={3} className="size-4.5 text-status-good" />
              )}
            </span>
            <span className="sr-only">
              {className}: {missing === 0 ? "nothing missing" : `${missing} missing`}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-stage-muted">Enchants missing, raider by raider</p>
    </div>
  );
}

/** One in four, as four slots: three gold, one with nothing in it. */
export function OneInFour({ icon, empty }: { icon: string; empty: string }) {
  return (
    <div aria-hidden className="grid grid-cols-4 gap-3 sm:gap-5">
      {[icon, icon, icon, null].map((name, i) => (
        <div key={i} className="flex flex-col items-center gap-3">
          <GameSlot icon={name ?? empty} size="bar" lit={name !== null} className="[--slot:8rem]" />
          {name ? (
            <Check strokeWidth={3} className="size-6 text-status-good" />
          ) : (
            <X strokeWidth={3} className="size-6 text-status-bad" />
          )}
        </div>
      ))}
    </div>
  );
}
