import Link from "next/link";
import { Gem, FlaskConical, Sparkles, ScrollText } from "lucide-react";
import AdSlot from "@/app/components/AdSlot";
import {
  BreadcrumbJsonLd,
  CheckCards,
  FaqSection,
  GearCheckList,
  type CheckCard,
  type FaqItem,
  type GearCheck,
} from "@/app/components/AuditSections";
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
  {
    label: "Missing enchants",
    severity: "CRITICAL",
    detail:
      "Chest, cloak, wrists, gloves, legs, boots and main-hand weapon, checked against what the player had equipped during the pull.",
  },
  {
    label: "Empty gem sockets",
    severity: "WARNING",
    detail: "Sockets left unfilled on otherwise raid-ready gear.",
  },
  {
    label: "Wrong gem type",
    severity: "WARNING",
    detail:
      "Gems whose stats don't suit the player's role, such as a spell power gem in a warrior's gear.",
  },
  {
    label: "Missing weapon oil or sharpening stone",
    severity: "NOTE",
    detail:
      "Superior Wizard Oil, Superior Mana Oil, Adamantite Sharpening Stone, Fel Sharpening Stone and the rest of the TBC set.",
  },
  {
    label: "Under-leveled items",
    severity: "NOTE",
    detail:
      "Pieces well below the item level of the rest of the raider's gear, flagged as likely upgrade slots.",
  },
];

const CONSUMABLE_CHECKS: CheckCard[] = [
  {
    icon: FlaskConical,
    title: "Flasks & elixirs",
    body: "Flasks, plus the battle-elixir and guardian-elixir pairing that TBC raiders run instead. A raider with only one half of the pair gets flagged.",
  },
  {
    icon: ScrollText,
    title: "Food buffs & scrolls",
    body: "Well Fed food buffs and stat scrolls, checked per pull rather than per night — so a raider who ate before the first boss and never again is visible.",
  },
  {
    icon: Sparkles,
    title: "Raid buffs",
    body: "Paladin Blessings, Power Word: Fortitude and the other class buff families, matched against the roles that should have received them. Blessing of Salvation on a tank is called out as a threat problem.",
  },
  {
    icon: Gem,
    title: "Talent builds",
    body: "Raiders who pulled with talent points unspent. A TBC raider should have all 61 spent, and it is easy to miss for weeks.",
  },
];

const FAQ: FaqItem[] = [
  {
    q: "What does the TBC raid audit check?",
    a: "Gear (missing enchants, empty sockets, gems that don't suit the role, missing weapon oils and sharpening stones, under-leveled items), consumables (flasks, battle and guardian elixirs, food buffs, scrolls), raid buffs from every buff-giving class, and incomplete talent builds. Every check runs for the whole raid at once, per pull.",
  },
  {
    q: "Is it free?",
    a: "Yes. ParseForge is free, there is no account to create, and there is no limit on how many reports you can audit.",
  },
  {
    q: "Do I need to install an addon?",
    a: "No. The audit reads a Warcraft Logs report you have already uploaded, so anything your raid logged is available. Nothing gets installed in-game.",
  },
  {
    q: "Which TBC raids are supported?",
    a: "Karazhan, Gruul's Lair, Magtheridon's Lair, Serpentshrine Cavern, Tempest Keep, Hyjal Summit, Black Temple, Sunwell Plateau, and Zul'Aman — including TBC Anniversary realms.",
  },
  {
    q: "Can I audit a single raider instead of the whole raid?",
    a: "Yes. The audit runs raid-wide by default, and you can also open any individual character to see their gear, consumables, buff uptime, and talent build on their own.",
  },
  {
    q: "Does it work for WoW Forever, Classic Era and Wrath too?",
    a: "Yes. ParseForge supports WoW Forever, Classic Era, Season of Discovery, The Burning Crusade, Wrath of the Lich King, Cataclysm, Mists of Pandaria, and Anniversary realms. The consumable, enchant, and talent databases switch to match the game your log came from.",
  },
];

export default function TbcAuditPage() {
  return (
    <main className="mx-auto max-w-3xl py-16 space-y-14">
      <BreadcrumbJsonLd name="TBC Raid Audit" path="/tbc-audit" />

      <header className="space-y-5">
        <h1 className="text-3xl font-bold tracking-tight text-gradient-gold">
          WoW TBC Raid Audit
        </h1>
        <p className="text-muted-foreground leading-relaxed">
          Paste a Warcraft Logs report URL and ParseForge audits every raider in
          it — missing enchants, empty gem sockets, flasks, food buffs, weapon
          oils, raid buffs, and unspent talent points. Free, no account, no
          addon.
        </p>
        <ReportUrlForm gameVersion="tbc" />
      </header>

      <section className="space-y-5">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Gear checks
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Gear is read from the combat log itself, so it reflects what each
          raider actually had on during the pull — not what they were wearing
          when they last logged out.
        </p>
        <GearCheckList checks={GEAR_CHECKS} />
      </section>

      <AdSlot id="tbc-audit-mid" />

      <section className="space-y-5">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Consumable, buff & talent checks
        </h2>
        <CheckCards cards={CONSUMABLE_CHECKS} />
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          How to audit your TBC raid
        </h2>
        <ol className="space-y-2 text-sm text-muted-foreground list-decimal list-inside leading-relaxed">
          <li>Upload your raid night to Warcraft Logs as usual.</li>
          <li>Paste the report URL into the box above.</li>
          <li>
            Open the <strong className="text-foreground">Buff &amp; Gear Audit</strong>{" "}
            tab to see the whole raid at once.
          </li>
          <li>
            Pick a single pull, or check every kill of the night at once, to work
            through what came back.
          </li>
        </ol>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Findings are ordered by severity, so missing enchants surface above
          cosmetic notes. A raid of 25 usually has a handful of genuine problems
          buried in it, and they tend to be the same two or three people every
          week.
        </p>
      </section>

      <FaqSection items={FAQ} />

      <section className="space-y-3 border-t border-white/[0.06] pt-10">
        <h2 className="text-lg font-semibold text-foreground">Related</h2>
        <ul className="space-y-2 text-sm leading-relaxed">
          <li>
            <Link href="/wow-forever" className="text-gold-from hover:underline">
              WoW Forever Log Analyzer
            </Link>
          </li>
          <li>
            <Link
              href="/guides/raid-preparation-checklist"
              className="text-gold-from hover:underline"
            >
              Raid Preparation Checklist
            </Link>{" "}
            <span className="text-muted-foreground">
              — what to fix before the audit finds it
            </span>
          </li>
          <li>
            <Link
              href="/guides/how-to-analyze-wow-classic-logs"
              className="text-gold-from hover:underline"
            >
              How to Analyze Your Logs
            </Link>{" "}
            <span className="text-muted-foreground">
              — the full report walkthrough
            </span>
          </li>
          <li>
            <Link
              href="/guides/improve-dps-wow-classic"
              className="text-gold-from hover:underline"
            >
              How to Improve Your DPS in WoW Classic
            </Link>
          </li>
          <li>
            <Link href="/guides" className="text-muted-foreground hover:text-foreground">
              All guides &rarr;
            </Link>
          </li>
        </ul>
      </section>

      <AdSlot id="tbc-audit-end" />
    </main>
  );
}
