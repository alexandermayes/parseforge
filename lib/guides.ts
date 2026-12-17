/** The published guides, in the order every list on the site shows them. */
export interface Guide {
  slug: string;
  title: string;
  description: string;
}

export const GUIDES: readonly Guide[] = [
  {
    slug: "how-to-analyze-wow-classic-logs",
    title: "How to Analyze WoW Forever & Classic Logs",
    description:
      "Read a Warcraft Logs report in seven steps, from upload to what to fix.",
  },
  {
    slug: "improve-dps-wow-classic",
    title: "How to Improve Your DPS in WoW Classic",
    description:
      "Eight fixes, starting with the ones that take five minutes.",
  },
  {
    slug: "raid-preparation-checklist",
    title: "WoW Forever & Classic Raid Preparation Checklist",
    description:
      "Consumables, enchants, talents and world buffs, ready to tick off.",
  },
  {
    slug: "wow-classic-loot-council-tools",
    title: "Best Loot Council Tools for WoW Classic",
    description:
      "What to look for, and how logs help you make the call.",
  },
  {
    slug: "warcraft-logs-vs-parseforge",
    title: "Warcraft Logs vs ParseForge",
    description:
      "What each one does, side by side.",
  },
];

export function guidePath(guide: Guide): string {
  return `/guides/${guide.slug}`;
}
