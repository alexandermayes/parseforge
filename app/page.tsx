import Link from "next/link";
import { LandingHero } from "./components/LandingHero";
import FeaturedReports from "./components/FeaturedReports";
import { SUPPORTED_GAMES_TEXT } from "@/lib/game-versions";
import { GUIDES, guidePath } from "@/lib/guides";

// ISR: regenerate hourly so the server-rendered report links below stay fresh
// without a redeploy, and so the WCL meta fan-out in FeaturedReports runs at most
// once per hour rather than per request.
export const revalidate = 3600;

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "ParseForge",
  url: "https://parseforge.gg",
  description:
    "Free WoW Forever, Classic and TBC log analyzer. Compare your raid performance against top-ranked players: DPS, gear, consumables, buffs, and talents.",
  applicationCategory: "GameApplication",
  operatingSystem: "Any",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  featureList: [
    "DPS and HPS percentile analysis",
    "Gear and enchant auditing",
    "Consumable and buff uptime tracking",
    "Raid-wide performance overview",
    "Talent build comparison",
    "Personal improvement tracking across raids",
  ],
};

// WoW Forever first: it is the newest game and the one people arrive for.
const GAMES = [
  {
    href: "/wow-forever",
    title: "WoW Forever Raid Logs",
    body: "Raiding Onyxia's Lair, Hyjal Summit or The Barrow Deeps? The WoW Forever log analyzer uses the game's own enchants, consumables and talents, down to the new neck enchants.",
    link: "WoW Forever log analyzer",
  },
  {
    href: "/tbc-audit",
    title: "TBC Raid Audit",
    body: "Running The Burning Crusade? The TBC raid audit checks every raider for missing enchants, empty gem sockets, flasks, food buffs, weapon oils, raid buffs and unspent talent points, the whole raid in one pass.",
    link: "TBC raid audit",
  },
  {
    href: "/guides/how-to-analyze-wow-classic-logs",
    title: "WoW Classic Logs",
    body: `${SUPPORTED_GAMES_TEXT} all work. ParseForge reads the game from the log, so there is nothing to select.`,
    link: "How to analyze WoW Classic logs",
  },
];

export default function Home() {
  return (
    <main className="space-y-16 py-10 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingHero />

      <section aria-labelledby="games" className="space-y-6 border-t border-border pt-10">
        <h2 id="games" className="text-xl font-semibold tracking-tight">
          Works with your game
        </h2>
        <ul className="grid gap-x-10 gap-y-8 md:grid-cols-3">
          {GAMES.map(({ href, title, body, link }) => (
            <li key={href} className="space-y-2">
              <h3 className="font-medium">{title}</h3>
              <p className="max-w-measure leading-relaxed text-muted-foreground">{body}</p>
              <Link href={href} className="link inline-flex min-h-9 items-center">
                {link}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-x-14 gap-y-12 border-t border-border pt-10 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight">What is ParseForge?</h2>
          <p className="max-w-measure leading-relaxed text-muted-foreground">
            ParseForge analyzes your Warcraft Logs reports and compares your performance against top-ranked players on
            every boss fight. Paste any WoW Forever or WoW Classic report URL to get a full performance breakdown: DPS
            percentile, gear audit, consumable tracking, buff uptime, talent comparison, and cast efficiency.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight">How It Works</h2>
          <ol className="max-w-measure list-decimal space-y-2 pl-5 leading-relaxed text-muted-foreground">
            <li>Paste a Warcraft Logs report URL.</li>
            <li>Select a boss fight and your character.</li>
            <li>See your percentile, gear audit and buff tracking for that pull.</li>
            <li>Work down the list of fixes, starting with the one at the top.</li>
          </ol>
        </section>

        <FeaturedReports />

        <section className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight">Guides</h2>
          <ul className="divide-y divide-border border-y border-border">
            {GUIDES.map((g) => (
              <li key={g.slug}>
                <Link href={guidePath(g)} className="flex min-h-12 items-center py-2 underline-offset-4 hover:underline">
                  {g.title}
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/guides" className="link inline-flex min-h-9 items-center text-sm">
            All guides
          </Link>
        </section>
      </div>

      <div className="space-y-1 text-sm leading-relaxed text-muted-foreground">
        <p>
          Powered by the{" "}
          <a href="https://www.warcraftlogs.com" target="_blank" rel="noopener noreferrer" className="link">
            Warcraft Logs
          </a>{" "}
          v2 API. The code is on{" "}
          <a href="https://github.com/alexandermayes/parseforge" target="_blank" rel="noopener noreferrer" className="link">
            GitHub
          </a>
          .
        </p>
        {/* Not the same Discord as the footer's, which is ParseForge's own
            server. Both are kept (05-RESEARCH.md Pitfall 1). */}
        <p>
          Built by{" "}
          <a href="https://discord.gg/bigyikes" target="_blank" rel="noopener noreferrer" className="link">
            Big Yikes
          </a>
          , the developer&apos;s own WoW community.
        </p>
      </div>
    </main>
  );
}
