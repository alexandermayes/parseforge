import type { ReactNode } from "react";
import { X } from "lucide-react";
import ComparisonBar, { ComparisonLegend } from "./ComparisonBar";
import { gameIconUrl } from "./GameIcon";
import GameSlot from "./GameSlot";

// Drawings that say what a paragraph used to. Each has a caption or a
// screen-reader description, because the bars themselves are decoration.

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="panel p-5 text-sm text-foreground">
      <div aria-hidden>{children}</div>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}

// The same cut-offs and colours as percentileColor in lib/constants.ts.
const TIERS = [
  { from: 0, to: 25, color: "bg-tier-common" },
  { from: 25, to: 50, color: "bg-tier-uncommon" },
  { from: 50, to: 75, color: "bg-tier-rare" },
  { from: 75, to: 95, color: "bg-tier-epic" },
  { from: 95, to: 99, color: "bg-tier-legendary" },
  { from: 99, to: 100, color: "bg-tier-artifact" },
];

/** What a percentile means, on the colours it is shown in. */
export function PercentileFigure() {
  return (
    <Figure label="A percentile from 0 to 100. At the 50th, half the ranked players did more damage and half did less. Colors run from gray through green, blue, purple and orange to gold at the 99th.">
      <div className="flex gap-0.5">
        {TIERS.map(({ from, to, color }) => (
          <span key={from} className={`h-3 min-w-1.5 rounded-sm ${color}`} style={{ flexGrow: to - from }} />
        ))}
      </div>
      <div className="relative mt-1.5 h-5 text-xs text-muted-foreground tabular-nums">
        {[0, 25, 50, 75, 95].map((n) => (
          <span key={n} className={`absolute ${n === 0 ? "" : "-translate-x-1/2"}`} style={{ left: `${n}%` }}>
            {n}
          </span>
        ))}
      </div>
      <p className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span>Everyone out-damaged you</span>
        <span>You out-damaged everyone</span>
      </p>
    </Figure>
  );
}

const UPTIMES = [
  { icon: "inv_alchemy_endlessflask_06", label: "Flask", percent: 100, note: "Up all fight" },
  { icon: "inv_misc_food_15", label: "Food", percent: 62, note: "Ran out" },
  { icon: "inv_potion_141", label: "Weapon oil", percent: 0, note: "Never used" },
];

export function UptimeFigure() {
  return (
    <Figure label="An example: a flask up for 100% of the fight, food that ran out at 62%, and a weapon oil that was never used.">
      <div className="space-y-4">
        {UPTIMES.map(({ icon, label, percent, note }) => (
          <div key={label} className="flex items-center gap-3.5">
            <GameSlot icon={icon} />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="flex justify-between gap-3">
                <span className="font-medium">{label}</span>
                <span
                  className={
                    percent === 100 ? "text-muted-foreground" : percent > 0 ? "text-status-warn" : "text-status-bad"
                  }
                >
                  {note}
                </span>
              </p>
              <ComparisonBar kind="you" percent={percent} />
            </div>
          </div>
        ))}
      </div>
    </Figure>
  );
}

// Where each cast starts, as a share of the pull. The gaps are the point.
const CASTS = {
  you: [0, 8, 16, 34, 42, 62, 70, 78, 94],
  them: [0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88],
};

/** Gaps between casts, yours against a top player's. */
export function CastGapsFigure() {
  return (
    <Figure label="Two rows of casts over one fight. Yours has three gaps where nothing was cast; the top player's has none.">
      <div className="space-y-3">
        <ComparisonLegend them="Top player" />
        {(["you", "them"] as const).map((who) => (
          <div key={who} className="relative h-10 overflow-hidden rounded-sm bg-surface-3">
            {CASTS[who].map((left) => (
              <span
                key={left}
                className={`absolute inset-y-0 border-b-6 bg-cover bg-center ${who === "you" ? "border-status-info" : "border-muted-foreground"}`}
                style={{
                  left: `${left}%`,
                  width: "7%",
                  backgroundImage: `url(${gameIconUrl("spell_fire_flamebolt")})`,
                }}
              />
            ))}
          </div>
        ))}
      </div>
    </Figure>
  );
}

/** A real item as the game shows it, with what the audit would flag. */
export function TooltipFigure() {
  return (
    <figure className="flex items-start gap-2 text-sm text-foreground">
      <GameSlot icon="inv_crown_01" />
      <div aria-hidden className="dark game-tooltip w-full max-w-72">
        <p className="text-base font-medium" style={{ color: "var(--quality-epic)" }}>
          Voidheart Crown
        </p>
        <p className="flex justify-between">
          <span>Head</span>
          <span>Cloth</span>
        </p>
        <p>164 Armor</p>
        <p>+39 Stamina</p>
        <p>+36 Intellect</p>
        <ul className="mt-2 space-y-0.5 border-t border-border pt-2 text-status-bad">
          {["No enchant", "Empty meta socket", "Empty red socket"].map((problem) => (
            <li key={problem} className="flex items-center gap-1.5">
              <X className="size-4 shrink-0" />
              {problem}
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="sr-only">
        An example: the tooltip of Voidheart Crown, a cloth helm from TBC, with no enchant and nothing in its meta
        socket or its red one.
      </figcaption>
    </figure>
  );
}
