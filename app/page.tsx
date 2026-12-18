import Link from "next/link";
import { LandingHero } from "./components/LandingHero";
import FeaturedReports from "./components/FeaturedReports";
import GameIcon from "./components/GameIcon";
import HowItWorks from "./components/HowItWorks";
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

// What a report covers. Labels only: the report explains itself.
const CHECKS = [
  { icon: "ability_marksmanship", label: "DPS & HPS percentile" },
  { icon: "inv_enchant_formulasuperior_01", label: "Gear & enchants" },
  { icon: "inv_alchemy_endlessflask_06", label: "Flasks & food" },
  { icon: "spell_holy_wordfortitude", label: "Buff uptime" },
  { icon: "ability_rogue_sprint", label: "Casts per minute" },
  { icon: "inv_misc_book_11", label: "Talent builds" },
];

// WoW Forever first: it is the newest game and the one people arrive for.
const GAMES = [
  {
    href: "/wow-forever",
    title: "WoW Forever raid logs",
    body: "Onyxia's Lair, Hyjal Summit and The Barrow Deeps, with neck enchants checked.",
  },
  {
    href: "/tbc-audit",
    title: "TBC raid audit",
    body: "Missing enchants, gems, flasks and buffs for the whole raid at once.",
  },
  {
    href: "/guides/how-to-analyze-wow-classic-logs",
    title: "WoW Classic logs",
    body: "Classic Era, Season of Discovery, Wrath, Cataclysm, Mists of Pandaria and Anniversary.",
  },
];

export default function Home() {
  return (
    <main className="space-y-14 py-10 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingHero />

      <section aria-labelledby="how" className="space-y-5 border-t border-border pt-10">
        <h2 id="how" className="text-xl font-semibold tracking-tight">
          How it works
        </h2>
        <HowItWorks />
      </section>

      <section aria-labelledby="checks" className="space-y-5 border-t border-border pt-10">
        <h2 id="checks" className="text-xl font-semibold tracking-tight">
          What it checks
        </h2>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
          {CHECKS.map(({ icon, label }) => (
            <li key={label} className="flex items-center gap-3 text-sm font-medium lg:flex-col lg:items-start">
              <GameIcon name={icon} />
              {label}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="games" className="space-y-5 border-t border-border pt-10">
        <h2 id="games" className="text-xl font-semibold tracking-tight">
          Works with your game
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {GAMES.map(({ href, title, body }) => (
            <li key={href}>
              <Link
                href={href}
                className="group surface-card block h-full space-y-1 p-4 transition-interactive hover:border-muted-foreground/50"
              >
                <h3 className="font-medium underline-offset-4 group-hover:underline">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-x-14 gap-y-12 border-t border-border pt-10 lg:grid-cols-2">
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
        </section>
      </div>

      {/* Not the same Discord as the footer's, which is ParseForge's own
          server. Both are kept (05-RESEARCH.md Pitfall 1). */}
      <p className="text-sm leading-relaxed text-muted-foreground">
        Built by{" "}
        <a href="https://discord.gg/bigyikes" target="_blank" rel="noopener noreferrer" className="link">
          Big Yikes
        </a>{" "}
        on data from{" "}
        <a href="https://www.warcraftlogs.com" target="_blank" rel="noopener noreferrer" className="link">
          Warcraft Logs
        </a>
        . Code on{" "}
        <a href="https://github.com/alexandermayes/parseforge" target="_blank" rel="noopener noreferrer" className="link">
          GitHub
        </a>
        .
      </p>
    </main>
  );
}
