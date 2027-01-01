// What the consumables tab shows for one raider, over every pull or just one.
// The check itself is made on the server, in consumable-check.ts.

import type { CLAConsumableNeed, CLAPlayerResult, CLAUsedConsumable } from "./cla-types";

export interface NeedState extends CLAConsumableNeed {
  /** What they used for it, most pulls first, and whatever added nothing last. */
  used: CLAUsedConsumable[];
  /** Pulls they had something for it. */
  covered: number;
  /** Pulls they should have had something and didn't. */
  gaps: number;
}

export interface ConsumableState {
  /** How many of the pulls they were in. */
  pulls: number;
  needs: NeedState[];
  /** Used, but for nothing on the list. */
  also: CLAUsedConsumable[];
}

/** Null when they weren't in the pull, or in any of them. */
export function consumableState(
  { fightData, consumableCheck }: Pick<CLAPlayerResult, "fightData" | "consumableCheck">,
  selected: number | "all",
): ConsumableState | null {
  const pulls = fightData.map(({ fightId }) => fightId).filter((id) => selected === "all" || id === selected);
  if (pulls.length === 0) return null;

  const used = consumableCheck.used
    .map((item) => ({ ...item, fightIds: item.fightIds.filter((id) => pulls.includes(id)) }))
    .filter(({ fightIds }) => fightIds.length > 0)
    .sort((a, b) => Number(a.outdoneBy !== null) - Number(b.outdoneBy !== null) || b.fightIds.length - a.fightIds.length);
  const pullsWith = (items: CLAUsedConsumable[]) => new Set(items.flatMap(({ fightIds }) => fightIds));
  const elixirPulls = pullsWith(used.filter(({ category }) => category.endsWith("elixir")));

  return {
    pulls: pulls.length,
    needs: consumableCheck.needs.map((need) => {
      const items = used.filter(({ covers }) => covers.includes(need.key));
      const had = pullsWith(items);
      // Where a flask has a row of its own, elixirs will do instead of one.
      const excused = (id: number) => need.key === "flask" && elixirPulls.has(id);
      return {
        ...need,
        used: items,
        covered: had.size,
        gaps: need.expected ? pulls.filter((id) => !had.has(id) && !excused(id)).length : 0,
      };
    }),
    also: used.filter(({ covers }) => covers.length === 0),
  };
}
