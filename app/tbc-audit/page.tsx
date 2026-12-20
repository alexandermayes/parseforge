import AdSlot from "@/app/components/AdSlot";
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
import DemoReportLink from "@/app/components/DemoReportLink";
import FindingStage, { RaidFrames } from "@/app/components/FindingStage";
import GameSlot from "@/app/components/GameSlot";
import GearSlots from "@/app/components/GearSlots";
import PosterHeading from "@/app/components/PosterHeading";
import ReportUrlForm from "@/app/components/ReportUrlForm";
import { DEMO_AUDIT } from "@/lib/demo-audit";
import { pageMetadata } from "@/lib/page-metadata";

// Dedicated landing page for `tbc audit` search intent. GSC (Jul 2026) shows
// ~3.3k impressions/28d at position ~4.9 for that query with the homepage as
// the only thing ranking — unlike the navigational "wow tbc logs" cluster,
// these searchers want an auditing tool, which is exactly the Buff & Gear
// Audit tab. This page targets that intent directly instead of making the
// general-purpose homepage compete for it.
export const metadata = pageMetadata({
  // Keep short: the root layout appends " | ParseForge" (13 chars), so this
  // must stay under ~47 to survive SERP truncation at ~60.
  title: "WoW TBC Raid Audit — Free Buff & Gear Checker",
  description:
    "Free TBC raid audit. Paste a Warcraft Logs URL to check every raider for missing enchants, empty gem sockets, flasks, food buffs, weapon oils, and raid buffs.",
  path: "/tbc-audit",
  shareDescription:
    "Paste a Warcraft Logs URL to audit your whole TBC raid for missing enchants, gems, flasks, food, weapon oils, and raid buffs.",
});

const STEPS = [
  { icon: "inv_letter_15", text: "Paste your log" },
  { icon: "inv_misc_spyglass_03", text: "See who's missing what" },
  { icon: "inv_misc_horn_01", text: "Tell them before the next pull" },
];

const GEAR_CHECKS: GearCheck[] = [
  { icon: "trade_engraving", label: "Missing enchants", severity: "CRITICAL" },
  { icon: "inventoryslot_empty", label: "Empty gem sockets", severity: "WARNING" },
  {
    icon: "inv_jewelcrafting_livingruby_03",
    label: "Wrong gem type",
    severity: "WARNING",
    detail: "Spell power on a warrior, say.",
  },
  {
    icon: "inv_stone_sharpeningstone_07",
    label: "Missing weapon oil or sharpening stone",
    severity: "NOTE",
    detail: "Wizard Oil, Mana Oil, Adamantite and Fel Sharpening Stones.",
  },
  {
    // Worn Shortsword, the one a warrior starts with.
    icon: "inv_sword_04",
    label: "Under-leveled items",
    severity: "NOTE",
  },
];

const FAQ: FaqItem[] = [
  {
    q: "What does the TBC raid audit check?",
    a: "Gear: missing enchants, empty sockets, gems that don't suit the role, missing weapon oils and sharpening stones, and under-leveled items. Consumables: flasks, battle and guardian elixirs, food buffs and scrolls. It also checks raid buffs from every class that brings one, and unspent talent points. All of it runs for the whole raid, pull by pull.",
  },
  {
    q: "Is it free?",
    a: "Yes. There's no account to make and no limit on how many reports you audit.",
  },
  {
    q: "Do I need to install an addon?",
    a: "No. It reads the log you already uploaded to Warcraft Logs.",
  },
  {
    q: "Which TBC raids are supported?",
    a: "Karazhan, Gruul's Lair, Magtheridon's Lair, Serpentshrine Cavern, Tempest Keep, Hyjal Summit, Black Temple, Sunwell Plateau and Zul'Aman, including TBC Anniversary realms.",
  },
  {
    q: "Can I audit a single raider instead of the whole raid?",
    a: "Yes. Open any raider to see their own gear, consumables, buff uptime and talents.",
  },
  {
    q: "Does it work for WoW Forever, Classic Era and Wrath too?",
    a: "Yes. WoW Forever, Classic Era, Season of Discovery, The Burning Crusade, Wrath of the Lich King, Cataclysm, Mists of Pandaria and Anniversary realms all work, each checked against its own consumables, enchants and talents.",
  },
];

const enchantsMissing = DEMO_AUDIT.raid.filter((r) => r.missing > 0).length;

export default function TbcAuditPage() {
  return (
    <LandingPage>
      <BreadcrumbJsonLd name="TBC Raid Audit" path="/tbc-audit" />

      <header className="space-y-8">
        <PosterHeading as="h1" size="poster">
          WoW TBC Raid Audit
        </PosterHeading>
        <div className="max-w-3xl space-y-6">
          <p className="max-w-measure text-lg leading-relaxed text-muted-foreground">
            See who in your raid is missing enchants, gems, flasks, food or buffs.
          </p>
          <ReportUrlForm destination="audit" />
        </div>
      </header>

      <FindingStage
        label="An example audit"
        value={String(enchantsMissing)}
        unit={`of ${DEMO_AUDIT.raid.length} raiders`}
        finding="were missing an enchant."
        source="On a real kill of The Lurker Below."
        picture={<RaidFrames raid={DEMO_AUDIT.raid} />}
      >
        <ul className="space-y-3">
          <li className="flex items-center gap-3">
            <GameSlot icon="inv_potion_117" size="sm" />
            {DEMO_AUDIT.noFlask} had neither a flask nor both elixirs
          </li>
          <li className="flex items-center gap-3">
            <GameSlot icon="inv_misc_food_60" size="sm" />
            {DEMO_AUDIT.noFood} hadn&apos;t eaten
          </li>
        </ul>
        <DemoReportLink tab="cla" placement="stage">
          Open this audit
        </DemoReportLink>
      </FindingStage>

      <LandingSection title="How to audit your TBC raid">
        <ActionSteps steps={STEPS} />
      </LandingSection>

      <LandingSection title="Gear checks">
        <div className="grid items-center gap-x-16 gap-y-8 lg:grid-cols-2">
          <GearSlots gameVersion="tbc" />
          <GearCheckList checks={GEAR_CHECKS} />
        </div>
      </LandingSection>

      <AdSlot id="tbc-audit-mid" />

      <LandingSection title="Consumable, buff & talent checks">
        <div className="grid gap-5 lg:grid-cols-2">
          <BentoPanel as="h3" title="Flasks & elixirs">
            <WaysFigure
              rows={[
                { icons: ["inv_potion_117"], label: "A flask", mark: "good" },
                { icons: ["inv_potion_127", "inv_potion_155"], label: "Battle and guardian elixirs", mark: "good" },
                { icons: ["inv_potion_127", null], label: "Just one elixir", mark: "bad" },
              ]}
            />
          </BentoPanel>
          <BentoPanel as="h3" title="Food buffs & scrolls">
            <div className="space-y-5">
              <PullsFigure icon="inv_misc_food_60" />
              <p className="text-muted-foreground">Checked on every pull, not just the first.</p>
            </div>
          </BentoPanel>
          <BentoPanel as="h3" title="Raid buffs">
            <BuffsFigure
              buffs={[
                { icon: "spell_holy_wordfortitude", name: "Fortitude", note: "Everyone", mark: "good" },
                { icon: "spell_magic_magearmor", name: "Blessings", note: "By role", mark: "good" },
                { icon: "spell_holy_sealofsalvation", name: "Salvation on a tank", note: "Called out", mark: "bad" },
              ]}
            />
          </BentoPanel>
          <BentoPanel as="h3" title="Talent builds">
            <div className="space-y-5">
              <TalentsFigure
                builds={[
                  {
                    talents: [
                      { icon: "ability_hunter_beasttaming", name: "Beast Mastery", points: "41" },
                      { icon: "ability_marksmanship", name: "Marksmanship", points: "19", short: true },
                      { icon: "ability_hunter_swiftstrike", name: "Survival", points: "0" },
                    ],
                  },
                ]}
              />
              <p className="text-muted-foreground">One point still unspent.</p>
            </div>
          </BentoPanel>
        </div>
      </LandingSection>

      <FaqSection items={FAQ} />

      <RelatedLinks
        links={[
          { href: "/wow-forever", label: "WoW Forever log analyzer", icon: "inv_misc_head_dragon_01" },
          {
            href: "/guides/raid-preparation-checklist",
            label: "Raid preparation checklist",
            icon: "inv_misc_bag_10",
          },
          { href: "/guides/how-to-analyze-wow-classic-logs", label: "How to analyze your logs", icon: "inv_scroll_07" },
          {
            href: "/guides/improve-dps-wow-classic",
            label: "How to improve your DPS in WoW Classic",
            icon: "spell_fire_flamebolt",
          },
        ]}
      />

      <AdSlot id="tbc-audit-end" />
    </LandingPage>
  );
}
