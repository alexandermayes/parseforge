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
      "A step-by-step walkthrough of reading Warcraft Logs reports and using ParseForge to turn raw data into actionable improvements.",
  },
  {
    slug: "improve-dps-wow-classic",
    title: "How to Improve Your DPS in WoW Classic",
    description:
      "Practical tips for boosting your damage output, from rotation fundamentals and consumables to gear optimization and buff uptime.",
  },
  {
    slug: "raid-preparation-checklist",
    title: "WoW Forever & Classic Raid Preparation Checklist",
    description:
      "Everything you need before pulling the first boss: consumables, enchants, talents, world buffs, and how to verify it all with ParseForge.",
  },
  {
    slug: "wow-classic-loot-council-tools",
    title: "Best Loot Council Tools for WoW Classic",
    description:
      "What to look for in a loot council tool, and how to combine one with log analysis for fairer loot decisions.",
  },
  {
    slug: "warcraft-logs-vs-parseforge",
    title: "Warcraft Logs vs ParseForge",
    description:
      "Warcraft Logs stores your raid data. ParseForge analyzes it. Learn how they complement each other and when to use which.",
  },
];

export function guidePath(guide: Guide): string {
  return `/guides/${guide.slug}`;
}
