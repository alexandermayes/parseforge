import type { ReactNode } from "react";
import { displayFont } from "@/app/fonts";
import { cn } from "@/lib/utils";

/**
 * A line set as a poster. Two to seven words that break into two lines: a payoff
 * or an order, never a label. `poster` opens or closes a page, once each;
 * `chapter` opens a section.
 */
export default function PosterHeading({
  as: Heading = "h2",
  size = "chapter",
  id,
  className,
  children,
}: {
  as?: "h1" | "h2" | "h3" | "p";
  size?: "poster" | "chapter";
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Heading
      id={id}
      className={cn(displayFont.variable, size === "poster" ? "type-poster" : "type-chapter", className)}
    >
      {children}
    </Heading>
  );
}
