"use client";

import { useId, type ReactNode } from "react";
import { classColor } from "@/lib/constants";
import { spacedName } from "@/lib/utils";
import { ChevronRight } from "lucide-react";

interface PlayerAccordionRowProps {
  name: string;
  className: string;
  spec: string;
  isExpanded: boolean;
  onToggle: () => void;
  /** What is inside, so most rows never need opening. */
  summary: ReactNode;
  children?: ReactNode;
}

/** One raider in a list. Put the rows in an `AccordionList`. */
export default function PlayerAccordionRow({
  name,
  className,
  spec,
  isExpanded,
  onToggle,
  summary,
  children,
}: PlayerAccordionRowProps) {
  const panelId = useId();

  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        aria-controls={panelId}
        className="flex w-full cursor-pointer items-start gap-2 px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2 focus-visible:-outline-offset-2 sm:px-4"
      >
        <ChevronRight
          aria-hidden
          className={`mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform ${isExpanded ? "rotate-90" : ""}`}
        />
        <span className="grid min-w-0 flex-1 gap-x-4 gap-y-0.5 sm:grid-cols-[14rem_minmax(0,1fr)]">
          <span className="min-w-0">
            <span className="block truncate font-medium" style={{ color: classColor(className) }}>
              {name}
            </span>
            <span className="block text-xs text-muted-foreground">
              {spacedName(spec)} {spacedName(className)}
            </span>
          </span>
          <span className="min-w-0">{summary}</span>
        </span>
      </button>
      <div id={panelId} hidden={!isExpanded} className="border-t border-border bg-surface-0 px-4 sm:pl-10">
        {isExpanded && children}
      </div>
    </li>
  );
}

export function AccordionList({ children }: { children: ReactNode }) {
  return <ul className="surface-card divide-y divide-border overflow-hidden">{children}</ul>;
}
