import type { ComponentProps } from "react";
import type { ItemQuality } from "@/lib/game-art";
import { cn } from "@/lib/utils";
import { gameIconUrl } from "./GameIcon";

/**
 * A game icon in the iron square the game keeps its icons in: a bag slot, or a
 * button on an action bar. It turns gold when the link around it is pointed at,
 * or when `lit`. Decoration, like `GameIcon`: the words beside it carry the meaning.
 */
export default function GameSlot({
  icon,
  size = "md",
  hotkey,
  count,
  lit = false,
  dim = false,
  cooldown = false,
  quality,
  img,
  className,
}: {
  /** The icon's name on Wowhead. */
  icon: string;
  /** `bar` shrinks with its column, for a full action bar on a phone. */
  size?: "sm" | "md" | "lg" | "bar";
  /** The number in the corner, as on an action bar. */
  hotkey?: number;
  /** The number at the bottom, as on a stack in a bag. */
  count?: number;
  lit?: boolean;
  /** Greyed out: what it stands for isn't there. */
  dim?: boolean;
  /** Swept like a button on cooldown, while something loads. */
  cooldown?: boolean;
  /** For an item: its frame takes the colour of its quality, as in a bag. */
  quality?: ItemQuality;
  /** For a picture from somewhere else, as in `BossIcon`. */
  img?: ComponentProps<"img">;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      data-size={size}
      data-lit={lit || undefined}
      data-dim={dim || undefined}
      data-cooldown={cooldown || undefined}
      data-quality={quality}
      className={cn("game-slot", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a 2 KB icon from Wowhead's CDN */}
      {icon && <img src={gameIconUrl(icon, "large")} alt="" width={56} height={56} loading="lazy" {...img} />}
      {hotkey !== undefined && <span className="game-slot-key">{hotkey}</span>}
      {count !== undefined && <span className="game-slot-key game-slot-count">{count}</span>}
    </span>
  );
}
