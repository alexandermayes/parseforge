import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import GuideFooter from "@/app/components/GuideFooter";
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
    <main className="mx-auto max-w-[40rem] py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <article className="space-y-10">
        <header className="space-y-3">
          <Link
            href="/guides"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="size-4" />
            All guides
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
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
          <h2 className="text-xl font-semibold tracking-tight">
            Step 1: Upload Your Log to Warcraft Logs
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            If you haven&apos;t already, install the{" "}
            <a
              href="https://www.warcraftlogs.com/client/download"
              target="_blank"
              rel="noopener noreferrer"
              className="link"
            >
              Warcraft Logs Uploader
            </a>
            . Enable combat logging in-game with{" "}
            <code className="rounded bg-surface-2 px-1.5 py-0.5 text-sm break-all">
              /combatlog
            </code>{" "}
            before the raid, then upload the file after. You&apos;ll get a
            unique report URL like{" "}
            <code className="rounded bg-surface-2 px-1.5 py-0.5 text-sm break-all">
              classic.warcraftlogs.com/reports/ZjKgNYxVcAqR8pGJ
            </code>{" "}
            (or forever.warcraftlogs.com for WoW Forever).
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            Step 2: Paste the URL into ParseForge
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            Head to{" "}
            <Link href="/" className="link">
              parseforge.gg
            </Link>{" "}
            and paste your report URL. ParseForge reads which game it came from,
            then compares your performance with the top-ranked players on every
            boss fight in the report.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            Step 3: Pick a Fight and Your Character
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            Choose a pull at the top of the report, then pick your character from
            the roster on the Raid tab. ParseForge focuses the analysis on
            your performance on that specific pull.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            Step 4: Read the DPS &amp; HPS Analysis
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            The Player tab shows your DPS or HPS next to the top-ranked players
            of your class and spec on that encounter. The percentile comes from
            Warcraft Logs and tells you where you stand among everyone who logged
            a kill: at the 50th, half of players did more damage and half did
            less. Wipes are not ranked, so they have no percentile.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            Step 5: Audit Your Gear, Enchants &amp; Gems
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            The Gear section of the Player tab compares every slot of your equipment against what
            top players use. Missing enchants, empty gem sockets, and gems that
            don&apos;t suit your role are flagged. This is often the fastest way
            to find free performance, because an enchant takes minutes to fix. In
            WoW Forever, check your neck too: it can be enchanted, and there are
            no gems to worry about.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            Step 6: Check Consumables &amp; Buffs
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            ParseForge tracks your flask, elixir, food buff, and weapon
            enhancement uptime for the fight. Anything well short of 100% means
            it was applied late or ran out, so plan a refresh before that pull.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            Step 7: Review the Raid Overview
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            The Raid tab gives officers and raid leaders a bird&apos;s-eye
            view of the entire raid — throughput rankings, death counts,
            consumable compliance, and activity percentages for every player.
            Use it to spot patterns: if half the raid dropped food buffs on the
            same pull, that&apos;s a systemic issue worth addressing.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">What to Do with the Results</h2>
          <p className="text-muted-foreground leading-relaxed">
            Focus on the highest-impact suggestions first. A missing enchant or
            dropped flask is a bigger gain than squeezing one extra cast into
            your rotation. Work through improvements one at a time, re-log your
            next raid, and compare again to track your progress over time.
          </p>
        </section>

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-heading">Related Guides</h2>
          <ul className="space-y-2">
            <li>
              <Link href="/guides/improve-dps-wow-classic" className="link">
                How to Improve Your DPS in WoW Classic
              </Link>
            </li>
            <li>
              <Link href="/guides/raid-preparation-checklist" className="link">
                WoW Forever &amp; Classic Raid Preparation Checklist
              </Link>
            </li>
          </ul>
        </section>

        <GuideFooter />
      </article>
    </main>
  );
}
