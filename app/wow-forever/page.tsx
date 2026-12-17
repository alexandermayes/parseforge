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
import { FOREVER_RAIDS } from "@/lib/game-versions";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "WoW Forever Log Analyzer — Free Raid Audit",
  description:
    "Free WoW Forever log analyzer. Paste a Warcraft Logs URL to compare your parse with top players and check your raid for missing enchants, flasks, food and weapon buffs.",
  path: "/wow-forever",
});

const GEAR_CHECKS: GearCheck[] = [
  { label: "Missing enchants", severity: "CRITICAL" },
  { label: "Missing oil, stone or poison", severity: "NOTE", detail: "On the main hand, at the pull." },
  { label: "Under-leveled items", severity: "NOTE", detail: "Well below the rest of that raider's gear." },
];

const OTHER_CHECKS: CheckCard[] = [
  {
    icon: "inv_alchemy_endlessflask_06",
    title: "Flasks & elixirs",
    body: "Either one counts. There's no battle and guardian split here.",
  },
  {
    icon: "inv_misc_food_64",
    title: "Food & scrolls",
    body: "Checked on every pull, so you can see who ate once and never again.",
  },
  {
    icon: "ability_warrior_battleshout",
    title: "Raid buffs",
    body: "Battle Shout on every pull. Buffs the log leaves out say “Not recorded”.",
  },
  {
    icon: "inv_misc_book_11",
    title: "Talents",
    body: "Your build next to a top player's, and anyone with points unspent.",
  },
];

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
    q: "Why does a raid buff say \"Not recorded\"?",
    a: "WoW Forever logs usually leave out long buffs cast before the pull, such as Power Word: Fortitude or Arcane Intellect. ParseForge can't tell whether the raider had it, so it doesn't call it missing.",
  },
  {
    q: "Why does my parse say \"Not ranked\"?",
    a: "Warcraft Logs has no percentile for that fight. It never ranks wipes, and a fresh kill can take a little while to show up.",
  },
  {
    q: "Is it free?",
    a: "Yes, and you don't need an account or an addon.",
  },
];

export default function WowForeverPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-14 py-10 sm:py-14">
      <BreadcrumbJsonLd name="WoW Forever" path="/wow-forever" />

      <header className="space-y-5">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          WoW Forever Log Analyzer
        </h1>
        <p className="max-w-measure text-lg leading-relaxed text-muted-foreground">
          Paste a WoW Forever log. See how you compare with the top players of your spec, and what your raid forgot.
        </p>
        <ReportUrlForm />
      </header>

      <section className="space-y-5">
        <h2 className="text-xl font-semibold tracking-tight">How it works</h2>
        <HowItWorks />
      </section>

      <section className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight">Gear checks</h2>
          <p className="text-muted-foreground">What each raider wore on the pull, straight from the combat log.</p>
        </div>
        <div className="grid items-start gap-6 sm:grid-cols-2">
          <GearSlots gameVersion="forever" newSlots={[1]} />
          <GearCheckList checks={GEAR_CHECKS} />
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="text-xl font-semibold tracking-tight">
          Consumables, buffs & talents
        </h2>
        <CheckCards cards={OTHER_CHECKS} />
      </section>

      <section className="space-y-5">
        <h2 className="text-xl font-semibold tracking-tight">
          Raids and bosses
        </h2>
        <ul className="divide-y divide-border border-y border-border">
          {FOREVER_RAIDS.map((raid) => (
            <li key={raid.name} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
              <div>
                <h3 className="font-medium">{raid.name}</h3>
                <span className="text-sm text-muted-foreground">{raid.size} players</span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {raid.bosses.map((boss) => boss.name).join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <FaqSection items={FAQ} />

      <RelatedLinks
        links={[
          { href: "/guides/raid-preparation-checklist", label: "Raid preparation checklist" },
          { href: "/guides/how-to-analyze-wow-classic-logs", label: "How to analyze your logs" },
          { href: "/tbc-audit", label: "TBC raid audit" },
        ]}
      />
    </main>
  );
}
