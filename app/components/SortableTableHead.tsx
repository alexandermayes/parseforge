"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { STICKY_HEAD } from "./ScrollTable";

export interface SortState<K extends string> {
  key: K;
  dir: "asc" | "desc";
}

interface SortableTableHeadProps<K extends string> {
  label: string;
  sortKey: K;
  sort: SortState<K>;
  onSort: (sort: SortState<K>) => void;
  /** Which way the first click sorts: whichever puts the raiders to look at on top. */
  firstDir?: SortState<K>["dir"];
  className?: string;
  align?: "left" | "right" | "center";
}

export default function SortableTableHead<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  firstDir = "asc",
  className,
  align = "left",
}: SortableTableHeadProps<K>) {
  const active = sort.key === sortKey;
  const Icon = !active ? ChevronsUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;

  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
      className={cn("p-0 text-xs font-medium whitespace-nowrap text-muted-foreground", STICKY_HEAD, className)}
    >
      <button
        type="button"
        onClick={() =>
          onSort({ key: sortKey, dir: active ? (sort.dir === "asc" ? "desc" : "asc") : firstDir })
        }
        className={cn(
          "inline-flex h-11 w-full cursor-pointer items-center gap-1 px-3 transition-colors hover:text-foreground focus-visible:-outline-offset-2",
          align === "right" && "justify-end",
          align === "center" && "justify-center",
          active && "text-foreground",
        )}
      >
        {label}
        <Icon aria-hidden className={cn("size-3 shrink-0", active ? "text-gold-from" : "opacity-50")} />
      </button>
    </th>
  );
}
