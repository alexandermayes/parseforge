"use client";

import { useState } from "react";
import { bossPortraitUrl, mayHavePortrait } from "@/lib/game-art";
import { cn } from "@/lib/utils";
import { whenMissing } from "@/lib/when-missing";
import BossIcon from "./BossIcon";

/**
 * The boss as the dungeon journal draws it, for a stage about one boss. Its icon
 * takes over when the journal has no portrait. Decoration: the name is always
 * beside it. Set the width with `--portrait`; both are half as tall.
 */
export default function BossPortrait({
  boss,
  className,
}: {
  boss: { name: string; encounterID: number };
  className?: string;
}) {
  const [missing, setMissing] = useState<string | null>(null);
  if (missing === boss.name || !mayHavePortrait(boss.encounterID)) {
    // No bigger than 4rem: the icon is 56px.
    return <BossIcon id={boss.encounterID} className={cn("[--slot:min(4rem,calc(var(--portrait)/2))]", className)} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a 9 KB picture from Wowhead's CDN
    <img
      src={bossPortraitUrl(boss.name)}
      alt=""
      width={128}
      height={64}
      loading="lazy"
      {...whenMissing(() => setMissing(boss.name))}
      className={cn(
        // Cut off at the waist, so it fades out instead of ending on an edge.
        "aspect-2/1 h-auto w-(--portrait) shrink-0 mask-b-from-60% object-contain",
        className,
      )}
    />
  );
}
