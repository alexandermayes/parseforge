/** Where Wowhead serves the game's icons: `medium` is 36px, `large` 56px, the biggest there is. */
export function gameIconUrl(name: string, size: "medium" | "large" = "medium"): string {
  return `https://wow.zamimg.com/images/wow/icons/${size}/${name}.jpg`;
}

/** An icon from the game, beside the words it stands for. */
export default function GameIcon({ name, className = "size-9" }: { name: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a 1 KB icon from Wowhead's CDN
    <img
      src={gameIconUrl(name)}
      alt=""
      width={36}
      height={36}
      loading="lazy"
      className={`shrink-0 rounded-sm border border-border bg-surface-3 ${className}`}
    />
  );
}
