"use client";

import { useId, type ReactNode } from "react";
import { classColor } from "@/lib/constants";
import { classIcon } from "@/lib/game-art";
import { spacedName } from "@/lib/utils";
import { ChevronRight } from "lucide-react";
import GameSlot from "./GameSlot";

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
        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm transition-colors hover:bg-surface-2 dark:hover:bg-surface-3 focus-visible:-outline-offset-2 sm:px-6"
      >
        <GameSlot icon={classIcon(className)} className="self-start" />
        <span className="grid min-w-0 flex-1 gap-x-4 gap-y-1 sm:items-center sm:grid-cols-[14rem_minmax(0,1fr)]">
          <span className="min-w-0">
            <span className="block truncate text-base font-medium" style={{ color: classColor(className) }}>
              {name}
            </span>
            <span className="block text-xs text-muted-foreground">
              {spacedName(spec)} {spacedName(className)}
            </span>
          </span>
          <span className="min-w-0">{summary}</span>
        </span>
        <ChevronRight
          aria-hidden
          className={`size-4 shrink-0 text-muted-foreground transition-transform ${isExpanded ? "rotate-90" : ""}`}
        />
      </button>
      <div id={panelId} hidden={!isExpanded} className="border-t border-border px-4 sm:px-6">
        {isExpanded && children}
      </div>
    </li>
  );
}

export function AccordionList({ children }: { children: ReactNode }) {
  return <ul className="panel divide-y divide-border overflow-hidden p-0!">{children}</ul>;
}
