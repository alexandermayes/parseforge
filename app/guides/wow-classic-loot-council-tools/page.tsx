import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import GuideFooter from "@/app/components/GuideFooter";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "Best Loot Council Tools for WoW Classic",
  description:
    "What to look for in a loot council tool for your WoW Classic or WoW Forever guild, and how to combine one with log analysis for fair loot distribution.",
  path: "/guides/wow-classic-loot-council-tools",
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
      name: "Best Loot Council Tools for WoW Classic",
      item: "https://parseforge.gg/guides/wow-classic-loot-council-tools",
    },
  ],
};

export default function LootCouncilToolsGuide() {
  return (
    <main className="mx-auto max-w-[36rem] py-10 sm:py-14">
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
            Best Loot Council Tools for WoW Classic
          </h1>
          <p className="text-muted-foreground text-lg">
            Running loot council without good tooling leads to drama. Here&apos;s
            how to pick the right tools and combine them with log analysis for
            fairer, faster loot decisions.
          </p>
        </header>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            Why Loot Council Needs Data
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            Loot council works best when decisions are backed by evidence, not
            gut feeling. Tools that track attendance, performance trends, and
            gear gaps give your council objective criteria to point to — which
            reduces the &quot;why did they get loot over me?&quot; conversations
            that kill guilds.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            What to Look For in a Loot Tool
          </h2>
          <ul className="space-y-2 text-muted-foreground leading-relaxed list-disc pl-5">
            <li>
              <strong className="text-foreground">Loot list management</strong>{" "}
              — players submit their wishlists before raid so the council can
              plan ahead
            </li>
            <li>
              <strong className="text-foreground">Attendance tracking</strong>{" "}
              — automated logging of who shows up, ideally pulled from Warcraft
              Logs
            </li>
            <li>
              <strong className="text-foreground">Gear audit integration</strong>{" "}
              — see who actually needs an upgrade vs. who&apos;s fishing for
              minor sidegrades
            </li>
            <li>
              <strong className="text-foreground">Transparency</strong> — a
              master sheet or history view so the whole raid can see loot
              distribution over time
            </li>
            <li>
              <strong className="text-foreground">Performance context</strong>{" "}
              — log-based analysis showing who&apos;s putting in the work with
              their current gear
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            Using Log Analysis for Loot Decisions
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            This is where{" "}
            <Link href="/" className="link">
              ParseForge
            </Link>{" "}
            fits in. Before your council meets, run the raid log through
            ParseForge to see:
          </p>
          <ul className="space-y-2 text-muted-foreground leading-relaxed list-disc pl-5">
            <li>
              Which players have gear gaps flagged by the{" "}
              <Link
                href="/guides/how-to-analyze-wow-classic-logs"
                className="link"
              >
                gear audit
              </Link>
            </li>
            <li>
              Who&apos;s consistently performing well relative to their gear
              (high percentile with worse items = high-value loot target)
            </li>
            <li>
              Who&apos;s missing enchants or consumables — a sign they may not
              get the most out of new gear
            </li>
            <li>
              Buff uptime and activity percentages to complement attendance data
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            The Bottom Line
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            The best loot council setup combines a loot tracking tool for
            wishlists and distribution history with a log analyzer like
            ParseForge for performance context. Objective data makes loot
            decisions defensible — and keeps your raiders happy.
          </p>
        </section>

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-heading">Related Guides</h2>
          <ul className="space-y-2">
            <li>
              <Link
                href="/guides/how-to-analyze-wow-classic-logs"
                className="link"
              >
                How to Analyze WoW Forever &amp; Classic Logs
              </Link>
            </li>
            <li>
              <Link
                href="/guides/raid-preparation-checklist"
                className="link"
              >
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
