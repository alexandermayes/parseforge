import { toWowheadDomain, type GameVersionId } from "@/lib/game-versions";

/** An item name that opens on Wowhead, with Wowhead's own tooltip on hover. */
export default function ItemLink({
  id,
  name,
  gameVersion,
  className = "",
  icon = true,
}: {
  id: number;
  name?: string;
  gameVersion: GameVersionId;
  className?: string;
  /** Off where the row draws its own, larger icon. */
  icon?: boolean;
}) {
  const domain = toWowheadDomain(gameVersion);
  return (
    <a
      href={`https://www.wowhead.com/${domain}/item=${id}`}
      target="_blank"
      rel="noopener noreferrer"
      className={`hover:underline ${className}`}
      data-wowhead={`item=${id}&domain=${domain}`}
      {...(icon ? {} : { "data-wh-iconize-link": "false" })}
    >
      {name || `Item #${id}`}
    </a>
  );
}

/** Gems in an item, which logs don't always name. */
export function GemLinks({
  gems,
  gameVersion,
}: {
  gems: readonly { id: number; name?: string }[];
  gameVersion: GameVersionId;
}) {
  return gems.map((gem, i) => (
    <ItemLink
      key={i}
      id={gem.id}
      name={gem.name || (gems.length > 1 ? `Gem ${i + 1}` : "Gem")}
      gameVersion={gameVersion}
      className="inline-flex min-h-6 items-center"
    />
  ));
}
