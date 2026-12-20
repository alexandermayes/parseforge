import Link from "next/link";
import GameSlot from "@/app/components/GameSlot";
import GuidePage, { GuideSection } from "@/app/components/GuidePage";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "Best Loot Council Tools for WoW Classic",
  description:
    "What to look for in a loot council tool for your WoW Classic or WoW Forever guild, and how to combine one with log analysis for fair loot distribution.",
  path: "/guides/wow-classic-loot-council-tools",
});

const FEATURES = [
  { icon: "inv_scroll_03", title: "Loot lists", body: "Raiders send in wishlists before the raid." },
  {
    icon: "achievement_guildperk_everybodysfriend",
    title: "Attendance",
    body: "Who shows up, ideally pulled from Warcraft Logs.",
  },
  { icon: "inv_chest_plate16", title: "Gear checks", body: "Who needs the upgrade, and who wants a sidegrade." },
  { icon: "inv_misc_book_09", title: "A public history", body: "The whole raid can see who got what." },
  { icon: "ability_marksmanship", title: "Performance", body: "What people do with the gear they already have." },
];

export default function LootCouncilToolsGuide() {
  return (
    <GuidePage
      slug="wow-classic-loot-council-tools"
      intro="Loot council without records leads to drama. A good tool keeps the records, and your logs fill in the rest."
      related={["how-to-analyze-wow-classic-logs", "raid-preparation-checklist"]}
    >
      <GuideSection title="What to look for in a loot tool" icon="inv_misc_bag_10">
        <ul className="divide-y divide-border border-y border-border">
          {FEATURES.map(({ icon, title, body }) => (
            <li key={title} className="flex items-center gap-3.5 py-3">
              <GameSlot icon={icon} />
              <p>
                <span className="font-medium text-foreground">{title}</span>
                <span className="block text-sm">{body}</span>
              </p>
            </li>
          ))}
        </ul>
      </GuideSection>

      <GuideSection title="What your logs can tell the council" icon="inv_scroll_07">
        <p>
          Run the raid log through ParseForge before you meet. The{" "}
          <Link href="/guides/how-to-analyze-wow-classic-logs" className="link">
            gear audit
          </Link>{" "}
          shows who has gaps to fill.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>A high percentile in worse gear makes someone a good pick for an upgrade.</li>
          <li>Missing enchants or consumables suggest new gear won&apos;t be used to the full.</li>
          <li>Buff uptime and activity fill in what attendance alone misses.</li>
        </ul>
      </GuideSection>

      <GuideSection title="Why it helps to have numbers" icon="ability_warrior_challange">
        <p>
          When someone asks &quot;why did they get loot over me?&quot;, you can point to attendance, performance and
          gear gaps. That conversation goes a lot better than &quot;we just felt like it&quot;.
        </p>
      </GuideSection>
    </GuidePage>
  );
}
