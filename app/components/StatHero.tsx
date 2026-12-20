import type { CSSProperties } from "react";
import { displayFont } from "@/app/fonts";
import { statScale } from "@/lib/stat-scale";
import { cn } from "@/lib/utils";

/**
 * One number at full scale, its unit tucked under the right edge. The number
 * never travels without its unit. Give it a `key` that changes with the result,
 * so it lands once for each.
 */
export default function StatHero({
  value,
  unit,
  className,
}: {
  /** Already formatted: "439", "3,304". */
  value: string;
  unit: string;
  className?: string;
}) {
  return (
    <p
      className={cn(displayFont.variable, "stat-hero", className)}
      style={{ "--stat-scale": statScale(value) } as CSSProperties}
    >
      <span className="stat-hero-value animate-stamp">{value}</span> <span className="stat-hero-unit">{unit}</span>
    </p>
  );
}
