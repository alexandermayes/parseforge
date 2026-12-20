"use client";

import { toWowheadDomain, type GameVersionId } from "@/lib/game-versions";

/**
 * Build a map of guid → display name, appending "(Rank N)" when
 * multiple abilities share the same base name but have different guids.
 * Lower guid = lower rank (matches WoW's spell ID ordering).
 */
export function buildRankedNames(items: { name: string; guid: number }[]): Map<number, string> {
  // Group guids by base name
  const byName = new Map<string, number[]>();
  for (const item of items) {
    const existing = byName.get(item.name);
    if (existing) {
      if (!existing.includes(item.guid)) existing.push(item.guid);
    } else {
      byName.set(item.name, [item.guid]);
    }
  }

  const result = new Map<number, string>();
  for (const [name, guids] of byName) {
    if (guids.length === 1) {
      result.set(guids[0], name);
    } else {
      // Sort by guid ascending (lower guid = lower rank)
      guids.sort((a, b) => a - b);
      for (let i = 0; i < guids.length; i++) {
        result.set(guids[i], `${name} (Rank ${i + 1})`);
      }
    }
  }
  return result;
}

export default function SpellLink({
  name,
  guid,
  gameVersion,
  className = "",
  icon = true,
  inList = false,
}: {
  name: string;
  guid: number;
  gameVersion: GameVersionId;
  className?: string;
  /** Off where the row draws its own, larger icon. */
  icon?: boolean;
  /**
   * For a long list that shows its own icons: the tooltip stays, but the name
   * isn't a link, so getting past the list by keyboard doesn't take hundreds
   * of stops.
   */
  inList?: boolean;
}) {
  const domain = toWowheadDomain(gameVersion);
  // Wowhead tooltips require <a> with data-wowhead. renameLinks replaces
  // the <a>'s text content, but cannot touch children inside a <span>.
  return (
    <a
      {...(icon && !inList ? {} : { "data-wh-iconize-link": "false" })}
      {...(inList
        ? {}
        : {
            href: `https://www.wowhead.com/${domain}/spell=${guid}`,
            target: "_blank",
            rel: "noopener noreferrer",
          })}
      className={`${inList ? "" : "hover:underline"} ${className}`}
      data-wowhead={`spell=${guid}&domain=${domain}`}
    >
      <span className="pointer-events-none">{name}</span>
    </a>
  );
}
