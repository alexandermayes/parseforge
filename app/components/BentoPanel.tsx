import { useId, type ReactNode } from "react";
import { displayFont } from "@/app/fonts";
import { cn } from "@/lib/utils";

/**
 * A panel set apart by its fill, holding one piece of the product. No surface
 * goes inside it: divide with a hairline. Put panels in a grid, where they
 * stretch to the same height and their links line up.
 */
export default function BentoPanel({
  title,
  as: Heading = "h2",
  action,
  className,
  children,
}: {
  title: string;
  as?: "h2" | "h3";
  /** The way to the whole thing: one link or button, at the foot. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={cn(displayFont.variable, "panel flex flex-col gap-6", className)}>
      <Heading id={titleId} className="type-panel">
        {title}
      </Heading>
      <div className="flex-1">{children}</div>
      {action && <div>{action}</div>}
    </section>
  );
}
