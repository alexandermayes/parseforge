"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { GAME_PAGES } from "@/lib/games";
import { cn } from "@/lib/utils";
import GameSlot from "./GameSlot";
import LinkPending from "./LinkPending";

/**
 * The game pages behind one word. A `details`, so the links are in the HTML of
 * every page whether it is open or not, and it opens without JavaScript.
 */
export default function GamesMenu({ pathname, className }: { pathname: string; className?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute("open");

  useEffect(() => {
    const closeOutside = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, []);

  return (
    <details
      ref={ref}
      className="group relative"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !ref.current?.open) return;
        close();
        ref.current.querySelector("summary")?.focus();
      }}
    >
      <summary className={cn("cursor-pointer list-none gap-1 [&::-webkit-details-marker]:hidden", className)}>
        Games
        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="absolute top-full left-0 mt-2 w-56 rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-elevated">
        {GAME_PAGES.map(({ href, icon, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              onClick={close}
              className="flex min-h-13 items-center gap-3 rounded-md px-2 font-medium transition-colors hover:bg-surface-2 aria-[current]:bg-surface-2"
            >
              <GameSlot icon={icon} className="[--slot:2.25rem]" />
              {label}
              <LinkPending />
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
