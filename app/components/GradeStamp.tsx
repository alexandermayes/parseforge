import Image, { type StaticImageData } from "next/image";
import a from "@/app/art/grade-a.png";
import b from "@/app/art/grade-b.png";
import c from "@/app/art/grade-c.png";
import d from "@/app/art/grade-d.png";
import s from "@/app/art/grade-s.png";
import type { PerformanceGrade } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** Each one better made than the last: cracked iron, worn bronze, silver, gold, and gold with a molten S. */
export const GRADE_ART: Record<PerformanceGrade, StaticImageData> = { S: s, A: a, B: b, C: c, D: d };

/**
 * ParseForge's own grade, as a struck coin. Metal means grade and nothing else;
 * a Warcraft Logs percentile keeps the game's item-quality colours, which is how
 * the two are told apart.
 */
export default function GradeStamp({
  grade,
  size = "sm",
  className,
}: {
  grade: PerformanceGrade;
  /** `lg` is for the stage: one, beside the hero number. */
  size?: "sm" | "lg";
  className?: string;
}) {
  return (
    <Image
      src={GRADE_ART[grade]}
      alt={`Grade ${grade}`}
      width={400}
      height={400}
      sizes={size === "lg" ? "136px" : "44px"}
      loading="eager"
      data-size={size}
      className={cn("grade-stamp", size === "lg" && "animate-stamp", className)}
    />
  );
}
