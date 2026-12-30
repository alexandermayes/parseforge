"use client";

import type { FocusEvent, ReactNode } from "react";

/** Tabbing backwards stops a cell under the fixed first column. Bring it out. */
function uncoverFocused({ currentTarget: box, target }: FocusEvent<HTMLElement>) {
  requestAnimationFrame(() => {
    const cell = target.closest("th, td");
    const fixed = box.querySelector("thead th");
    if (!cell || !fixed || cell.matches(":first-child")) return;
    const covered = fixed.getBoundingClientRect().right - cell.getBoundingClientRect().left;
    if (covered > 0) box.scrollLeft -= covered;
  });
}

/**
 * A table that may be wider than the screen. It scrolls inside its own box,
 * by touch or with the arrow keys, under headers that stay in view. Where the
 * whole table fits, the box goes and the headers stick to the page instead.
 */
export default function ScrollTable({
  label,
  contained = false,
  children,
}: {
  label: string;
  /** For a table that can outgrow even a wide screen. Opening a row can bring its scrollbar, so there is room for one. */
  contained?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      data-contained={contained || undefined}
      onFocus={uncoverFocused}
      className={`group/scroll scroll-x relative max-h-[80svh] overflow-y-auto scroll-pt-11 rounded-lg border border-border ${
        contained ? "[scrollbar-gutter:stable]" : "xl:max-h-none xl:overflow-visible"
      }`}
    >
      <table className="w-full border-separate border-spacing-0 text-sm [&_tbody>tr:last-child>*]:border-b-0 [&_td]:border-b [&_td]:border-border [&_th]:border-b [&_th]:border-border">
        {children}
      </table>
    </div>
  );
}

/** Header cells: stay in view while the rows scroll. */
export const STICKY_HEAD = "sticky top-0 z-20 bg-surface-2 group-data-[contained]/scroll:top-0 xl:top-(--sticky-top)";

/** The first column, which says whose row it is. Opaque, so cells pass under it. */
export const STICKY_COLUMN = "sticky left-0 z-10 bg-surface-1 group-hover/row:bg-surface-2";
