import { useId } from "react";
import { displayFont } from "@/app/fonts";
import type { PerformanceGrade } from "@/lib/constants";
import { cn } from "@/lib/utils";

const METAL: Record<PerformanceGrade, string> = {
  S: "metal-gold",
  A: "metal-gold",
  B: "metal-silver",
  C: "metal-bronze",
  D: "metal-iron",
};

/** A coin with a milled edge. Only the S has one, so it isn't just a second gold A. */
function milledEdge(cx: number, cy: number, outer: number, inner: number, teeth: number): string {
  const points = Array.from({ length: teeth * 4 }, (_, i) => {
    const radius = i % 4 < 2 ? outer : inner;
    const angle = (i / (teeth * 4)) * Math.PI * 2;
    return `${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
}

const FACE = { cx: 56, cy: 56 };
const SIDE = { cx: 63, cy: 65 };

/**
 * ParseForge's own grade, as a struck coin. Metal means grade and nothing else;
 * a Warcraft Logs percentile keeps the game's item-quality colours, which is how
 * the two are told apart.
 */
export default function GradeStamp({
  grade,
  size = "sm",
  decorative = false,
  className,
}: {
  grade: PerformanceGrade;
  /** `lg` is for the stage: one, beside the hero number. */
  size?: "sm" | "lg";
  /** A picture of a grade that nobody got. Kept from a screen reader. */
  decorative?: boolean;
  className?: string;
}) {
  const faceId = useId();
  const coin = (at: typeof FACE) =>
    grade === "S" ? <path d={milledEdge(at.cx, at.cy, 54, 49, 28)} /> : <circle {...at} r={50} />;

  return (
    <svg
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": `Grade ${grade}` })}
      viewBox="0 0 120 122"
      data-size={size}
      className={cn(displayFont.variable, METAL[grade], "grade-stamp", size === "lg" && "animate-stamp", className)}
    >
      <defs>
        <linearGradient id={faceId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "var(--metal-hi)" }} />
          <stop offset="0.45" style={{ stopColor: "var(--metal-mid)" }} />
          <stop offset="1" style={{ stopColor: "var(--metal-lo)" }} />
        </linearGradient>
      </defs>
      <g style={{ fill: "var(--metal-side)" }}>{coin(SIDE)}</g>
      <g style={{ fill: `url(#${faceId})`, stroke: "var(--metal-hi)", strokeWidth: 2 }}>{coin(FACE)}</g>
      <circle {...FACE} r={40} fill="none" style={{ stroke: "var(--metal-side)", strokeWidth: 2 }} opacity={0.55} />
      <text
        aria-hidden
        x={54}
        y={77}
        textAnchor="middle"
        fontSize={60}
        fontWeight={800}
        fontStyle="italic"
        style={{ fill: "var(--metal-ink)", fontFamily: "var(--font-archivo), var(--font-geist-sans)" }}
      >
        {grade}
      </text>
    </svg>
  );
}
