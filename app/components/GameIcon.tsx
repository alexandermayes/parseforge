const ICON_BASE_URL = "https://wow.zamimg.com/images/wow/icons/medium/";

/** An icon from the game, beside the words it stands for. */
export default function GameIcon({ name, className = "size-9" }: { name: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a 1 KB icon from Wowhead's CDN
    <img
      src={`${ICON_BASE_URL}${name}.jpg`}
      alt=""
      width={36}
      height={36}
      loading="lazy"
      className={`shrink-0 rounded-sm border border-border bg-surface-3 ${className}`}
    />
  );
}
