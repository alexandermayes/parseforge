import {
  ActionSteps,
  BreadcrumbJsonLd,
  FaqSection,
  GearCheckList,
  LandingPage,
  LandingSection,
  RelatedLinks,
  type FaqItem,
  type GearCheck,
} from "@/app/components/AuditSections";
import BentoPanel from "@/app/components/BentoPanel";
import { BuffsFigure, PullsFigure, TalentsFigure, WaysFigure } from "@/app/components/CheckFigures";
import FindingStage, { OneInFour } from "@/app/components/FindingStage";
import GameSlot from "@/app/components/GameSlot";
import GearSlots from "@/app/components/GearSlots";
import PosterHeading from "@/app/components/PosterHeading";
import ReportUrlForm from "@/app/components/ReportUrlForm";
import { displayFont } from "@/app/fonts";
import { FOREVER_RAIDS } from "@/lib/game-versions";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "WoW Forever Log Analyzer — Free Raid Audit",
  description:
    "Free WoW Forever log analyzer. Paste a Warcraft Logs URL to compare your parse with top players and check your raid for missing enchants, flasks, food and weapon buffs.",
  path: "/wow-forever",
});

const STEPS = [
  { icon: "inv_letter_15", text: "Paste your log" },
  // Hunter's Mark.
  { icon: "ability_hunter_snipershot", text: "Pick a boss and a raider" },
  { icon: "inv_hammer_05", text: "Fix what's at the top" },
];

// Read off 16 public raid reports from launch week: 162 of 218 raiders had one.
const NECKS = { raiders: 218, enchanted: 162 };

const GEAR_CHECKS: GearCheck[] = [
  { icon: "trade_engraving", label: "Missing enchants", severity: "CRITICAL" },
  {
    icon: "inv_potion_105",
    label: "Missing oil, stone or poison",
    severity: "NOTE",
    detail: "Main hand, on the pull.",
  },
  {
    // Worn Shortsword, the one a warrior starts with.
    icon: "inv_sword_04",
    label: "Under-leveled items",
    severity: "NOTE",
  },
];

const RAID_ICONS: Record<string, string> = {
  "Onyxia's Lair": "inv_misc_head_dragon_01",
  // The wisps that saved the World Tree.
  "Hyjal Summit": "spell_nature_wispsplode",
  // Hibernate: the Barrow Deeps are where the druids sleep.
  "The Barrow Deeps": "spell_nature_sleep",
};

const FAQ: FaqItem[] = [
  {
    q: "Does ParseForge work with WoW Forever logs?",
    a: "Yes. Paste any public or unlisted report from forever.warcraftlogs.com. ParseForge reads the game from the log and checks it against WoW Forever's own enchants, consumables and talents.",
  },
  {
    q: "Which WoW Forever raids are supported?",
    a: "Onyxia's Lair, Hyjal Summit and The Barrow Deeps, every boss. A report with several raids in it works too.",
  },
  {
    q: "Can I use it for WoW Forever dungeons?",
    a: "Yes. You get gear, consumables, deaths and activity. Warcraft Logs only ranks raid bosses, so dungeon fights have no percentile and no top players to compare with.",
  },
  {
    q: 'Why does a raid buff say "Not recorded"?',
    a: "WoW Forever logs usually leave out long buffs cast before the pull, such as Power Word: Fortitude or Arcane Intellect. ParseForge can't tell whether the raider had it, so it doesn't call it missing.",
  },
  {
    q: 'Why does my parse say "Not ranked"?',
    a: "Warcraft Logs has no percentile for that fight. It never ranks wipes, and a fresh kill can take a little while to show up.",
  },
  {
    q: "Is it free?",
    a: "Yes, and you don't need an account or an addon.",
  },
];

export default function WowForeverPage() {
  return (
    <LandingPage>
      <BreadcrumbJsonLd name="WoW Forever" path="/wow-forever" />

      <header className="space-y-8">
        <PosterHeading as="h1" size="poster">
          WoW Forever Log Analyzer
        </PosterHeading>
        <div className="max-w-3xl space-y-6">
          <p className="max-w-measure text-lg leading-relaxed text-muted-foreground">
            Paste a WoW Forever log. See how you compare with the top players of your spec, and what your raid forgot.
          </p>
          <ReportUrlForm />
        </div>
      </header>

      <FindingStage
        label="Neck enchants in WoW Forever"
        value={String(NECKS.raiders - NECKS.enchanted)}
        unit={`of ${NECKS.raiders} raiders`}
        finding="had no neck enchant. Classic never had those."
        source="In 16 public raid reports from launch week."
        picture={<OneInFour icon="inv_jewelry_necklace_09" empty="inventoryslot_neck" />}
      />

      <LandingSection title="How it works">
        <ActionSteps steps={STEPS} />
      </LandingSection>

      <LandingSection title="Gear checks">
        <div className="grid items-center gap-x-16 gap-y-8 lg:grid-cols-2">
          <GearSlots gameVersion="forever" newSlots={[1]} />
          <GearCheckList checks={GEAR_CHECKS} />
        </div>
      </LandingSection>

      <LandingSection title="Consumables, buffs & talents">
        <div className="grid gap-5 lg:grid-cols-2">
          <BentoPanel as="h3" title="Flasks & elixirs">
            <div className="space-y-5">
              <WaysFigure
                rows={[
                  { icons: ["inv_potion_62"], label: "A flask", mark: "good" },
                  { icons: ["inv_potion_32"], label: "An elixir", mark: "good" },
                ]}
              />
              <p className="text-muted-foreground">Either counts. There&apos;s no battle and guardian split.</p>
            </div>
          </BentoPanel>
          <BentoPanel as="h3" title="Food & scrolls">
            <div className="space-y-5">
              <PullsFigure icon="inv_misc_food_65" />
              <p className="text-muted-foreground">Checked on every pull, not just the first.</p>
            </div>
          </BentoPanel>
          <BentoPanel as="h3" title="Raid buffs">
            <div className="space-y-5">
              <BuffsFigure
                buffs={[
                  { icon: "ability_warrior_battleshout", name: "Battle Shout", note: "Up", mark: "good" },
                  { icon: "spell_holy_wordfortitude", name: "Fortitude", note: "Not recorded", mark: "unknown" },
                ]}
              />
              <p className="text-muted-foreground">Some buffs never reach the log.</p>
            </div>
          </BentoPanel>
          <BentoPanel as="h3" title="Talents">
            <div className="space-y-5">
              <TalentsFigure
                builds={[
                  {
                    who: { label: "You", color: "bg-status-info" },
                    talents: [
                      { icon: "ability_rogue_eviscerate", name: "Cruelty", points: "5/5" },
                      { icon: "ability_ghoulfrenzy", name: "Flurry", points: "1/3", short: true },
                      { icon: "ability_searingarrow", name: "Impale", points: "2/2" },
                    ],
                  },
                  {
                    who: { label: "Top player", color: "bg-muted-foreground" },
                    talents: [
                      { icon: "ability_rogue_eviscerate", name: "Cruelty", points: "5/5" },
                      { icon: "ability_ghoulfrenzy", name: "Flurry", points: "3/3" },
                      { icon: "ability_searingarrow", name: "Impale", points: "2/2" },
                    ],
                  },
                ]}
              />
              <p className="text-muted-foreground">Plus anyone with points left unspent.</p>
            </div>
          </BentoPanel>
        </div>
      </LandingSection>

      <LandingSection title="Raids and bosses">
        <ul className={`${displayFont.variable} divide-y divide-border border-y border-border`}>
          {FOREVER_RAIDS.map((raid) => (
            <li key={raid.name} className="grid gap-x-16 gap-y-5 py-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
              <div className="flex items-center gap-4 self-start">
                <GameSlot icon={RAID_ICONS[raid.name]} size="lg" />
                <div className="space-y-1.5">
                  <h3 className="type-panel">{raid.name}</h3>
                  <p className="text-muted-foreground">{raid.size} players</p>
                </div>
              </div>
              <ol className="gap-x-8 self-center sm:columns-2">
                {raid.bosses.map((boss, i) => (
                  <li key={boss.name} className="flex gap-3 py-1">
                    {raid.bosses.length > 1 && (
                      <span aria-hidden className="w-5 shrink-0 text-right text-muted-foreground tabular-nums">
                        {i + 1}
                      </span>
                    )}
                    {boss.name}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      </LandingSection>

      <FaqSection items={FAQ} />

      <RelatedLinks
        links={[
          {
            href: "/guides/raid-preparation-checklist",
            label: "Raid preparation checklist",
            icon: "inv_misc_bag_10",
          },
          { href: "/guides/how-to-analyze-wow-classic-logs", label: "How to analyze your logs", icon: "inv_scroll_07" },
          { href: "/tbc-audit", label: "TBC raid audit", icon: "inv_misc_spyglass_03" },
        ]}
      />
    </LandingPage>
  );
}
