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
  className?: string;
}) {
  return (
    <span aria-hidden data-size={size} data-lit={lit || undefined} className={cn("game-slot", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a 2 KB icon from Wowhead's CDN */}
      <img src={gameIconUrl(icon, "large")} alt="" width={56} height={56} loading="lazy" />
      {hotkey !== undefined && <span className="game-slot-key">{hotkey}</span>}
      {count !== undefined && <span className="game-slot-key game-slot-count">{count}</span>}
    </span>
  );
}
