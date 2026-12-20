/** The published guides, in the order every list on the site shows them. */
export interface Guide {
  slug: string;
  title: string;
  description: string;
  /** The game icon that stands for it, by its name on Wowhead. */
  icon: string;
}

export const GUIDES: readonly Guide[] = [
  {
    slug: "how-to-analyze-wow-classic-logs",
    icon: "inv_scroll_07",
    title: "How to Analyze WoW Forever & Classic Logs",
    description:
      "Read a Warcraft Logs report in seven steps, from upload to what to fix.",
  },
  {
    slug: "improve-dps-wow-classic",
    icon: "spell_fire_flamebolt",
    title: "How to Improve Your DPS in WoW Classic",
    description:
      "Eight fixes, starting with the ones that take five minutes.",
  },
  {
    slug: "raid-preparation-checklist",
    icon: "inv_misc_bag_10",
    title: "WoW Forever & Classic Raid Preparation Checklist",
    description:
      "Consumables, enchants, talents and world buffs, ready to tick off.",
  },
  {
    slug: "wow-classic-loot-council-tools",
    icon: "inv_misc_coin_02",
    title: "Best Loot Council Tools for WoW Classic",
    description:
      "What to look for, and how logs help you make the call.",
  },
  {
    slug: "warcraft-logs-vs-parseforge",
    icon: "ability_warrior_challange",
    title: "Warcraft Logs vs ParseForge",
    description:
      "What each one does, side by side.",
  },
];

/** The seven steps of the log guide, which the list of guides shows as its action bar. */
export const LOG_GUIDE_ICONS = [
  "inv_letter_15",
  "trade_blacksmithing",
  "inv_misc_head_dragon_01",
  "ability_marksmanship",
  "inv_crown_01",
  "inv_alchemy_endlessflask_06",
  "achievement_guildperk_everybodysfriend",
] as const;

export function guidePath(guide: Guide): string {
  return `/guides/${guide.slug}`;
}
