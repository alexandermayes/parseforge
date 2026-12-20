import GuidePage, { GuideSection } from "@/app/components/GuidePage";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "WoW Forever & Classic Raid Prep Checklist",
  description:
    "Complete raid prep checklist for WoW Forever and WoW Classic: consumables, enchants, gems, talents, world buffs, and how to verify it all before raid night.",
  path: "/guides/raid-preparation-checklist",
});

const CHECKLIST: { icon: string; title: string; note?: string; items: string[] }[] = [
  {
    icon: "inv_chest_plate16",
    title: "Gear",
    items: ["Best gear on, including anything still in your bank", "Everything repaired"],
  },
  {
    icon: "inv_enchant_formulasuperior_01",
    title: "Enchants",
    items: [
      "Head, shoulders, cloak, chest, wrists, gloves, legs, boots and weapons, plus the neck in WoW Forever",
      "The right stats for your spec",
      "Sharpening stones, oils or poisons in your bags",
    ],
  },
  {
    icon: "inv_misc_gem_variety_01",
    title: "Gems",
    note: "TBC and later",
    items: ["No empty sockets. A cheap gem beats none", "Socket bonuses worth taking", "Meta gem active"],
  },
  {
    icon: "inv_misc_book_11",
    title: "Talents",
    items: ["A build for this raid tier", "PvE glyphs (Wrath and later)"],
  },
  {
    icon: "inv_alchemy_endlessflask_06",
    title: "Consumables",
    items: [
      "Flasks or elixirs for the whole night, plus spares for wipes",
      "At least 20 stat food",
      "Haste or mana potions",
      "Healthstones and bandages",
    ],
  },
  {
    icon: "inv_misc_head_dragon_01",
    title: "World buffs",
    note: "Classic Era and SoD",
    items: [
      "Guild timing for Rallying Cry of the Dragonslayer, Songflower and Darkmoon Faire",
      "Logged out in the instance, or Chronoboon used",
    ],
  },
  {
    icon: "inv_scroll_07",
    title: "Logging",
    items: ["Type /combatlog before the first pull", "Log uploaded to Warcraft Logs after the raid"],
  },
];

export default function RaidPrepGuide() {
  return (
    <GuidePage
      slug="raid-preparation-checklist"
      intro="Tick these off before the first pull. After the raid, paste your log into ParseForge to see what you missed."
      related={["how-to-analyze-wow-classic-logs", "improve-dps-wow-classic"]}
    >
      {CHECKLIST.map(({ icon, title, note, items }) => (
        <GuideSection key={title} title={title} icon={icon} note={note} className="ready-check">
          <ul className="divide-y divide-border border-y border-border text-foreground">
            {items.map((item) => (
              <li key={item}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3.5 py-2 has-checked:text-muted-foreground has-checked:line-through">
                  <input type="checkbox" className="size-5 shrink-0 cursor-pointer accent-primary" />
                  <span>{item}</span>
                </label>
              </li>
            ))}
          </ul>
        </GuideSection>
      ))}
    </GuidePage>
  );
}
