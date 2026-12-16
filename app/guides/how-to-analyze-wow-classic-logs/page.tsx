import Link from "next/link";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "How to Read WoW Forever, Classic & TBC Logs",
  description:
    "Confused by your Warcraft Logs report? A 7-step walkthrough: read your DPS and HPS parses, then audit gear, enchants, gems, consumables, and raid buffs.",
  path: "/guides/how-to-analyze-wow-classic-logs",
  shareDescription:
    "Step-by-step guide to reading Warcraft Logs reports for WoW Forever, Classic and TBC, and turning raw parses into raid improvements.",
});

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: "https://parseforge.gg",
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "Guides",
      item: "https://parseforge.gg/guides",
    },
    {
      "@type": "ListItem",
      position: 3,
      name: "How to Analyze WoW Forever & Classic Logs",
      item: "https://parseforge.gg/guides/how-to-analyze-wow-classic-logs",
    },
  ],
};

export default function AnalyzeLogsGuide() {
  return (
    <main className="mx-auto max-w-3xl py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <article className="prose-custom space-y-8">
        <header className="space-y-3">
          <Link
            href="/guides"
            className="text-sm text-muted-foreground hover:text-gold-from"
          >
            &larr; All Guides
          </Link>
          <h1 className="text-3xl font-bold tracking-tight text-gradient-gold">
            How to Analyze WoW Forever &amp; Classic Logs
          </h1>
          <p className="text-muted-foreground text-lg">
            Warcraft Logs captures everything that happens in a raid, but raw
            data isn&apos;t the same as insight. This guide walks you through
            reading a log report and using ParseForge to surface the changes
            that actually matter.
          </p>
        </header>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">
            Step 1: Upload Your Log to Warcraft Logs
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            If you haven&apos;t already, install the{" "}
            <a
              href="https://www.warcraftlogs.com/client/download"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold-from hover:underline"
            >
              Warcraft Logs Uploader
            </a>
            . Enable combat logging in-game with{" "}
            <code className="rounded bg-surface-2 px-1.5 py-0.5 text-sm">
              /combatlog
            </code>{" "}
            before the raid, then upload the file after. You&apos;ll get a
            unique report URL like{" "}
            <code className="rounded bg-surface-2 px-1.5 py-0.5 text-sm">
              forever.warcraftlogs.com/reports/abc123
            </code>{" "}
            (or classic.warcraftlogs.com for Classic, TBC and later).
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">
            Step 2: Paste the URL into ParseForge
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            Head to{" "}
            <Link href="/" className="text-gold-from hover:underline">
              parseforge.gg
            </Link>{" "}
            and paste your report URL. ParseForge reads which game it came from,
            then compares your performance with the top-ranked players on every
            boss fight in the report.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">
            Step 3: Pick a Fight and Your Character
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            Use the fight selector to choose a boss encounter, then pick your
            character from the raid roster. ParseForge focuses the analysis on
            your performance on that specific pull.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">
            Step 4: Read the DPS &amp; HPS Analysis
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            The player tab shows your DPS or HPS next to the top-ranked players
            of your class and spec on that encounter. The percentile comes from
            Warcraft Logs and tells you where you stand among everyone who logged
            a kill: at the 50th, half of players did more damage and half did
            less. Wipes are not ranked, so they have no percentile.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">
            Step 5: Audit Your Gear, Enchants &amp; Gems
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            The gear audit compares every slot of your equipment against what
            top players use. Missing enchants, empty gem sockets, and gems that
            don&apos;t suit your role are flagged. This is often the fastest way
            to find free performance, because an enchant takes minutes to fix. In
            WoW Forever, check your neck too: it can be enchanted, and there are
            no gems to worry about.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">
            Step 6: Check Consumables &amp; Buffs
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            ParseForge tracks your flask, elixir, food buff, and weapon
            enhancement uptime for the fight. Anything well short of 100% means
            it was applied late or ran out, so plan a refresh before that pull.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">
            Step 7: Review the Raid Overview
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            The raid overview tab gives officers and raid leaders a bird&apos;s-eye
            view of the entire raid — throughput rankings, death counts,
            consumable compliance, and activity percentages for every player.
            Use it to spot patterns: if half the raid dropped food buffs on the
            same pull, that&apos;s a systemic issue worth addressing.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">What to Do with the Results</h2>
          <p className="text-muted-foreground leading-relaxed">
            Focus on the highest-impact suggestions first. A missing enchant or
            dropped flask is a bigger gain than squeezing one extra cast into
            your rotation. Work through improvements one at a time, re-log your
            next raid, and compare again to track your progress over time.
          </p>
        </section>

        <section className="space-y-3 rounded-xl border border-white/[0.06] bg-surface-1 p-5">
          <h2 className="text-sm font-semibold">Related Guides</h2>
          <ul className="space-y-1.5 text-sm">
            <li>
              <Link href="/guides/improve-dps-wow-classic" className="text-gold-from hover:underline">
                How to Improve Your DPS in WoW Classic
              </Link>
            </li>
            <li>
              <Link href="/guides/raid-preparation-checklist" className="text-gold-from hover:underline">
                WoW Forever &amp; Classic Raid Preparation Checklist
              </Link>
            </li>
          </ul>
        </section>

        <footer className="flex items-center justify-between border-t border-white/[0.06] pt-6">
          <Link
            href="/guides"
            className="text-sm text-muted-foreground hover:text-gold-from"
          >
            &larr; All Guides
          </Link>
          <Link href="/" className="text-sm text-gold-from hover:underline">
            Try ParseForge &rarr;
          </Link>
        </footer>
      </article>
    </main>
  );
}
