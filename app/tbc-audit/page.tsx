import AdSlot from "@/app/components/AdSlot";
import {
  BreadcrumbJsonLd,
  CheckCards,
  FaqSection,
  GearCheckList,
  RelatedLinks,
  type CheckCard,
  type FaqItem,
  type GearCheck,
} from "@/app/components/AuditSections";
import GearSlots from "@/app/components/GearSlots";
import HowItWorks from "@/app/components/HowItWorks";
import ReportUrlForm from "@/app/components/ReportUrlForm";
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

const GEAR_CHECKS: GearCheck[] = [
  { label: "Missing enchants", severity: "CRITICAL" },
  { label: "Empty gem sockets", severity: "WARNING" },
  { label: "Wrong gem type", severity: "WARNING", detail: "Spell power in a warrior's gear, say." },
  {
    label: "Missing weapon oil or sharpening stone",
    severity: "NOTE",
    detail: "Wizard Oil, Mana Oil, Adamantite and Fel Sharpening Stones.",
  },
  { label: "Under-leveled items", severity: "NOTE", detail: "Well below the rest of that raider's gear." },
];

const CONSUMABLE_CHECKS: CheckCard[] = [
  {
    icon: "inv_alchemy_endlessflask_06",
    title: "Flasks & elixirs",
    body: "A flask, or a battle and a guardian elixir. One half of the pair gets flagged.",
  },
  {
    icon: "inv_misc_food_64",
    title: "Food buffs & scrolls",
    body: "Checked on every pull, so you can see who ate once and never again.",
  },
  {
    icon: "spell_holy_wordfortitude",
    title: "Raid buffs",
    body: "Blessings, Fortitude and the rest, by role. Salvation on a tank gets called out.",
  },
  {
    icon: "inv_misc_book_11",
    title: "Talent builds",
    body: "Anyone who pulled without all 61 points spent.",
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

export default function TbcAuditPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-14 py-10 sm:py-14">
      <BreadcrumbJsonLd name="TBC Raid Audit" path="/tbc-audit" />

      <header className="space-y-5">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          WoW TBC Raid Audit
        </h1>
        <p className="max-w-measure text-lg leading-relaxed text-muted-foreground">
          Paste a log and see who in your raid is missing enchants, gems, flasks, food or buffs.
        </p>
        <ReportUrlForm destination="audit" />
      </header>

      <section className="space-y-5">
        <h2 className="text-xl font-semibold tracking-tight">
          How to audit your TBC raid
        </h2>
        <HowItWorks kind="audit" />
      </section>

      <section className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight">
            Gear checks
          </h2>
          <p className="text-muted-foreground">What each raider wore on the pull, straight from the combat log.</p>
        </div>
        <div className="grid items-start gap-6 sm:grid-cols-2">
          <GearSlots gameVersion="tbc" />
          <GearCheckList checks={GEAR_CHECKS} />
        </div>
      </section>

      <AdSlot id="tbc-audit-mid" />

      <section className="space-y-5">
        <h2 className="text-xl font-semibold tracking-tight">
          Consumable, buff & talent checks
        </h2>
        <CheckCards cards={CONSUMABLE_CHECKS} />
      </section>

      <FaqSection items={FAQ} />

      <RelatedLinks
        links={[
          { href: "/wow-forever", label: "WoW Forever log analyzer" },
          { href: "/guides/raid-preparation-checklist", label: "Raid preparation checklist" },
          { href: "/guides/how-to-analyze-wow-classic-logs", label: "How to analyze your logs" },
          { href: "/guides/improve-dps-wow-classic", label: "How to improve your DPS in WoW Classic" },
        ]}
      />

      <AdSlot id="tbc-audit-end" />
    </main>
  );
}
