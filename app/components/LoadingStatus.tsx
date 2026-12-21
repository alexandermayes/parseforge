"use client";

import { useEffect, useState } from "react";
import GameSlot from "./GameSlot";

const SLOW_AFTER_MS = 8000;

/**
 * Says what is loading, and after a while that it hasn't stalled. Beside it a
 * button is on cooldown, which is how the game says "not yet".
 */
export default function LoadingStatus({
  icon = "trade_blacksmithing",
  children,
}: {
  /** What is loading, by its icon's name on Wowhead. The anvil stands for ParseForge. */
  icon?: string;
  children: string;
}) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <p role="status" className="flex items-center gap-4 text-muted-foreground">
      <GameSlot icon={icon} cooldown />
      <span>
        {children}
        {slow && " Still working. Long fights take a while."}
      </span>
    </p>
  );
}
