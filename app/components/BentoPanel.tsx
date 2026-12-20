import { useId, type ReactNode } from "react";
import Link from "next/link";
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
  action?: { href: string; label: string };
  className?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={cn(displayFont.variable, "panel flex flex-col gap-6", className)}>
      <Heading id={titleId} className="type-panel">
        {title}
      </Heading>
      <div>{children}</div>
      {action && (
        <Link
          href={action.href}
          className="mt-auto w-fit font-medium underline decoration-foreground/40 underline-offset-4 hover:decoration-current"
        >
          {action.label}
        </Link>
      )}
    </section>
  );
}
