import type { ComponentProps, CSSProperties } from "react";
import { cn } from "@/lib/utils";

/**
 * The surface a headline result sits on. Dark in both themes: it carries the
 * `dark` class itself, so any component placed on it picks up the dark tokens
 * without knowing where it is.
 *
 * One per screen, for the result the screen is about. Everything else goes in a
 * `BentoPanel`, or straight on the page.
 */
export default function Stage({
  glow,
  className,
  style,
  ...props
}: ComponentProps<"section"> & {
  /** The picked raider's `classColor()`. Decoration: no text depends on it. */
  glow?: string;
}) {
  return (
    <section
      className={cn("dark stage", className)}
      style={glow ? ({ "--stage-glow": glow, ...style } as CSSProperties) : style}
      {...props}
    />
  );
}
