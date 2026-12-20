import GuidePage, { GuideSection } from "@/app/components/GuidePage";
import { CastGapsFigure } from "@/app/components/GuideFigures";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "How to Improve Your DPS in WoW Classic",
  description:
    "Practical tips to increase your DPS in WoW Classic and WoW Forever raids: consumables, enchants, rotation, buff uptime, and how to benchmark against top players.",
  path: "/guides/improve-dps-wow-classic",
});

export default function ImproveDpsGuide() {
  return (
    <GuidePage
      slug="improve-dps-wow-classic"
      intro="Most DPS in WoW Classic and WoW Forever comes from preparation and uptime. Both are easier to fix than your reflexes."
      related={["how-to-analyze-wow-classic-logs", "raid-preparation-checklist"]}
    >
      <GuideSection title="1. Bring your consumables" icon="inv_alchemy_endlessflask_06">
        <p>
          This is the biggest free DPS increase there is. Flasks, elixirs, food, weapon buffs and potions can add 10-20%
          depending on your class. Check in your log that they stayed up all fight.
        </p>
      </GuideSection>

      <GuideSection title="2. Enchant and gem every slot" icon="inv_enchant_formulasuperior_01">
        <p>
          Missing enchants and empty sockets are the most common leaks. Enchant temporary gear too if you raid in it.
          WoW Forever has no gems, but it does have neck enchants.
        </p>
      </GuideSection>

      <GuideSection title="3. Keep casting" icon="spell_fire_flamebolt">
        <p>
          If you cast for 85% of the fight, the other 15% is gone, and no upgrade brings it back. Look for long runs
          during mechanics, slow swaps to adds, and standing still between phases.
        </p>
        <CastGapsFigure />
      </GuideSection>

      <GuideSection title="4. Follow your rotation" icon="ability_rogue_slicedice">
        <p>
          The gap between a 50th and a 90th percentile parse is often just sticking to your priority list under
          pressure. Practice on a dummy, then look in your log for clipped DoTs and cooldowns you sat on.
        </p>
      </GuideSection>

      <GuideSection title="5. Use the right talent build" icon="inv_misc_book_11">
        <p>
          ParseForge shows your talents next to the builds top players of your spec used on the same boss. One odd point
          rarely matters. A completely different build can cost you several percent.
        </p>
      </GuideSection>

      <GuideSection title="6. Keep your buffs up" icon="ability_warrior_battleshout">
        <p>
          A Warlock who lets Curse of Elements drop, or a Warrior who forgets Battle Shout, costs the whole raid. Your
          uptime is shown next to the top players&apos;.
        </p>
      </GuideSection>

      <GuideSection title="7. Compare yourself with top players" icon="inv_misc_spyglass_03">
        <p>
          Pick someone of your spec on the same boss and look for the biggest gap. It might be gear, consumables or
          uptime, and you won&apos;t know which until you look.
        </p>
      </GuideSection>

      <GuideSection title="8. Check again next week" icon="inv_misc_pocketwatch_01">
        <p>
          Fix one or two things per raid. ParseForge remembers your last report on each boss in your browser and shows
          what changed.
        </p>
      </GuideSection>
    </GuidePage>
  );
}
