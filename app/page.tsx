import Link from "next/link";
import BentoPanel from "./components/BentoPanel";
import DiscordCta from "./components/DiscordCta";
import ExampleStage from "./components/ExampleStage";
import FeaturedReports from "./components/FeaturedReports";
import ForgeHammer from "./components/ForgeHammer";
import GameSlot from "./components/GameSlot";
import GradeStamp from "./components/GradeStamp";
import HomePanels from "./components/HomePanels";
import HowItWorksDialog from "./components/HowItWorksDialog";
import PosterHeading from "./components/PosterHeading";
import ProofCapsule from "./components/ProofCapsule";
import RecentReports from "./components/RecentReports";
import ReportUrlForm from "./components/ReportUrlForm";
import { GAME_PAGES } from "@/lib/games";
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
const [FOREVER, TBC] = GAME_PAGES;
const GAMES = [
  { ...FOREVER, text: "WoW Forever" },
  { ...TBC, text: "TBC" },
  { href: "/guides/how-to-analyze-wow-classic-logs", icon: "inv_hammer_unique_sulfuras", text: "Classic" },
];

const EXTERNAL = { target: "_blank", rel: "noopener noreferrer", className: "link" };

export default function Home() {
  return (
    <main className="space-y-24 pt-8 pb-8 sm:pt-12 lg:space-y-32 lg:pt-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="space-y-16 lg:space-y-20">
        <header className="flex flex-col items-center gap-7 sm:gap-9 lg:gap-11">
          <ProofCapsule label="Supported games" items={GAMES} />

          {/* The coin and the hammer hang off the corners of the line. On a phone there is no
              room beside it, so they sit above and below and never cover a letter. */}
          <div className="relative w-full max-w-[75rem] max-sm:pt-13 max-sm:pb-15">
            <GradeStamp
              grade="S"
              decorative
              className="absolute top-0 left-0 w-[clamp(3.25rem,10vw,8.5rem)] -rotate-14 sm:-top-[14%]"
            />
            <PosterHeading as="h1" size="poster" className="relative text-center">
              <span className="block">Paste a log.</span>
              <span className="block">Fix the pull.</span>
            </PosterHeading>
            <ForgeHammer className="absolute right-0 bottom-0 w-[clamp(3.5rem,10vw,9rem)] rotate-18 sm:-bottom-[16%]" />
          </div>

          <div className="w-full max-w-3xl space-y-4">
            <ReportUrlForm compact poster />
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
              <p className="text-lg text-balance text-muted-foreground">
                See your raid next to the top players, and what to change.
              </p>
              <HowItWorksDialog className="max-sm:-ml-4" />
            </div>
          </div>
        </header>

        <RecentReports />
        <ExampleStage />
      </div>

      <HomePanels />

      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:[&>:only-child]:col-span-2">
          <BentoPanel title="Guides">
            <ul className="divide-y divide-border">
              {GUIDES.map((guide) => (
                <li key={guide.slug}>
                  <Link href={guidePath(guide)} className="group flex min-h-16 items-center gap-4 py-2.5 font-medium">
                    <GameSlot icon={guide.icon} />
                    <span className="underline-offset-4 group-hover:underline">{guide.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </BentoPanel>
          <FeaturedReports />
        </div>

        <section aria-labelledby="discord" className="panel flex flex-wrap items-center gap-x-6 gap-y-5">
          <GameSlot icon="ability_warrior_battleshout" size="lg" />
          <PosterHeading id="discord" className="mr-auto">
            Bug? Idea? Tell us.
          </PosterHeading>
          <DiscordCta placement="home" />
        </section>
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground -mt-12 lg:-mt-16">
        Built by{" "}
        <a href="https://yikesgaming.com" {...EXTERNAL}>
          Big Yikes
        </a>{" "}
        on data from{" "}
        <a href="https://www.warcraftlogs.com" {...EXTERNAL}>
          Warcraft Logs
        </a>
        . Code on{" "}
        <a href="https://github.com/alexandermayes/parseforge" {...EXTERNAL}>
          GitHub
        </a>
        .
      </p>
    </main>
  );
}
