"use client";

import { useState, type ComponentProps } from "react";
import { ART, bossIconUrl } from "@/lib/game-art";
import { whenMissing } from "@/lib/when-missing";
import GameSlot from "./GameSlot";

/**
 * A boss as an icon, for a list of them: every boss gets one the same size, so
 * their names line up. A skull stands in where Warcraft Logs has no icon.
 */
export default function BossIcon({
  id,
  ...slot
}: { /** The boss's `encounterID` in the log. */ id: number } & Omit<ComponentProps<typeof GameSlot>, "icon" | "img">) {
  const [missing, setMissing] = useState<number | null>(null);
  // Warcraft Logs numbers what isn't a boss 0.
  const drawn = id > 0 && missing !== id;
  const img = drawn ? { src: bossIconUrl(id), ...whenMissing(() => setMissing(id)) } : undefined;
  return <GameSlot {...slot} icon={ART.boss} img={img} />;
}
