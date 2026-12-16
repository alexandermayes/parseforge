import Link from "next/link";
import { FlaskConical, ListTree, ScrollText, Sparkles } from "lucide-react";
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
import { FOREVER_RAIDS } from "@/lib/game-versions";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "WoW Forever Log Analyzer — Free Raid Audit",
  description:
    "Free WoW Forever log analyzer. Paste a Warcraft Logs URL to compare your parse with top players and check your raid for missing enchants, flasks, food and weapon buffs.",
  path: "/wow-forever",
});

const GEAR_CHECKS: GearCheck[] = [
  {
    label: "Missing enchants",
    severity: "CRITICAL",
    detail:
      "Neck, chest, cloak, wrists, gloves, legs, boots and main-hand weapon. Neck enchants are new in WoW Forever, so check yours if you are coming back from Classic.",
  },
  {
    label: "Missing oil, stone or poison",
    severity: "NOTE",
    detail: "Raiders whose main-hand weapon had no temporary enchant on it at the pull.",
  },
  {
    label: "Under-leveled items",
    severity: "NOTE",
    detail:
      "Pieces well below the item level of the rest of the raider's gear, flagged as likely upgrade slots.",
  },
];

const OTHER_CHECKS: CheckCard[] = [
  {
    icon: FlaskConical,
    title: "Flasks & elixirs",
    body: "WoW Forever has no battle and guardian split, so every elixir a raider ran is listed, and either a flask or an elixir counts as covered.",
  },
  {
    icon: ScrollText,
    title: "Food & scrolls",
    body: "Food buffs and stat scrolls, checked pull by pull, so a raider who ate before the first boss and never again is visible.",
  },
  {
    icon: Sparkles,
    title: "Raid buffs",
    body: "Battle Shout is checked on every pull for the raiders it helps. Long buffs like Fortitude are often left out of WoW Forever logs, so those read “Not recorded” instead of being blamed on anyone.",
  },
  {
    icon: ListTree,
    title: "Talents",
    body: "Your build next to the closest top-ranked build for your spec, talent by talent, plus a warning for raiders who pulled with points unspent.",
  },
];

const FAQ: FaqItem[] = [
  {
    q: "Does ParseForge work with WoW Forever logs?",
    a: "Yes. Paste any public or unlisted report from forever.warcraftlogs.com. ParseForge reads the game from the log itself, so there is nothing to select, and it uses WoW Forever's own enchants, consumables and talents for every check.",
  },
  {
    q: "Which WoW Forever raids are supported?",
    a: "Onyxia's Lair, Hyjal Summit and The Barrow Deeps, with every boss in each. Reports that mix several raids work too.",
  },
  {
    q: "Can I use it for WoW Forever dungeons?",
    a: "Yes, dungeon bosses show gear, consumables, deaths and activity like any other fight. Warcraft Logs only ranks raid bosses, so dungeon fights have no percentile and no top players to compare with.",
  },
  {
    q: "Why does a raid buff say \"Not recorded\"?",
    a: "WoW Forever logs usually leave out long buffs that were cast before the pull, such as Power Word: Fortitude or Arcane Intellect. ParseForge cannot tell whether the raider had the buff, so it says so instead of calling it missing.",
  },
  {
    q: "Why does my parse say \"Not ranked\"?",
    a: "Warcraft Logs has no percentile for that fight. Wipes are never ranked, and a fresh kill can take a little while to appear. Everything else in the report still works.",
  },
  {
    q: "Is it free?",
    a: "Yes. ParseForge is free, there is no account to create, and there is nothing to install in-game.",
  },
];

export default function WowForeverPage() {
  return (
    <main className="mx-auto max-w-3xl py-16 space-y-14">
      <BreadcrumbJsonLd name="WoW Forever" path="/wow-forever" />

      <header className="space-y-5">
        <h1 className="text-3xl font-bold tracking-tight text-gradient-gold">
          WoW Forever Log Analyzer
        </h1>
        <p className="text-muted-foreground leading-relaxed">
          Paste a WoW Forever report from Warcraft Logs. See how you compare with
          the top-ranked players of your spec, and what your raid forgot: enchants,
          flasks, food, weapon buffs and talent points. Free, no account, no addon.
        </p>
        <ReportUrlForm gameVersion="forever" />
      </header>

      <section className="space-y-5">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Raids and bosses
        </h2>
        <div className="space-y-3">
          {FOREVER_RAIDS.map((raid) => (
            <div
              key={raid.name}
              className="rounded-xl border border-white/[0.06] bg-surface-1 p-5 space-y-2"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold text-foreground">{raid.name}</h3>
                <span className="text-caption text-muted-foreground">
                  {raid.size} players &middot; {raid.bosses.length}{" "}
                  {raid.bosses.length === 1 ? "boss" : "bosses"}
                </span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {raid.bosses.map((boss) => boss.name).join(" · ")}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="text-xl font-bold tracking-tight text-foreground">Gear checks</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Gear is read from the combat log, so it is what each raider had on during
          the pull, not what they were wearing when they logged out. WoW Forever has
          no gem sockets, so ParseForge never asks for any.
        </p>
        <GearCheckList checks={GEAR_CHECKS} />
      </section>

      <section className="space-y-5">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Consumables, buffs & talents
        </h2>
        <CheckCards cards={OTHER_CHECKS} />
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          How to analyze a WoW Forever raid
        </h2>
        <ol className="space-y-2 text-sm text-muted-foreground list-decimal list-inside leading-relaxed">
          <li>Upload your raid night to Warcraft Logs as usual.</li>
          <li>Paste the report URL into the box above and pick a boss.</li>
          <li>
            Open <strong className="text-foreground">Raid Overview</strong> for the
            whole raid at once, or{" "}
            <strong className="text-foreground">Buff &amp; Gear Audit</strong> for
            everything that was missing.
          </li>
          <li>
            Pick a character to compare their damage or healing, gear, talents and
            buffs with the top players of their spec.
          </li>
        </ol>
      </section>

      <FaqSection items={FAQ} />

      <section className="space-y-3 border-t border-white/[0.06] pt-10">
        <h2 className="text-lg font-semibold text-foreground">Related</h2>
        <ul className="space-y-2 text-sm leading-relaxed">
          <li>
            <Link
              href="/guides/raid-preparation-checklist"
              className="text-gold-from hover:underline"
            >
              Raid Preparation Checklist
            </Link>
          </li>
          <li>
            <Link
              href="/guides/how-to-analyze-wow-classic-logs"
              className="text-gold-from hover:underline"
            >
              How to Analyze Your Logs
            </Link>
          </li>
          <li>
            <Link href="/tbc-audit" className="text-gold-from hover:underline">
              TBC Raid Audit
            </Link>
          </li>
        </ul>
      </section>
    </main>
  );
}
