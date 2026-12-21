"use client";

import { useState } from "react";
import { bossPortraitUrl } from "@/lib/game-art";
import { cn } from "@/lib/utils";

/**
 * The boss as the dungeon journal draws it. Decoration: its name is always
 * beside it. A boss with no portrait on Wowhead gets nothing, not a gap.
 */
export default function BossPortrait({ boss, className }: { boss: string; className?: string }) {
  const [missing, setMissing] = useState<string | null>(null);
  if (missing === boss) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a 9 KB picture from Wowhead's CDN
    <img
      src={bossPortraitUrl(boss)}
      alt=""
      width={128}
      height={64}
      loading="lazy"
      onError={() => setMissing(boss)}
      className={cn(
        // Cut off at the waist, so it fades out instead of ending on an edge.
        "aspect-2/1 h-auto w-32 shrink-0 mask-b-from-60% object-contain",
        className,
      )}
    />
  );
}
