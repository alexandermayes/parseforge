import type { Metadata } from "next";
import type { ReactNode } from "react";
import Script from "next/script";
import { Check, X } from "lucide-react";
import BentoPanel from "@/app/components/BentoPanel";
import BossIcon from "@/app/components/BossIcon";
import { BuffsFigure, PullsFigure, TalentsFigure, WaysFigure } from "@/app/components/CheckFigures";
import ComparisonBar from "@/app/components/ComparisonBar";
import ComparisonRow, { COMPARISON_LIST } from "@/app/components/ComparisonRow";
import DemoReportLink from "@/app/components/DemoReportLink";
import ExampleStage from "@/app/components/ExampleStage";
import FindingStage, { RaidFrames } from "@/app/components/FindingStage";
import ForgeLoading from "@/app/components/ForgeLoading";
import GameSlot from "@/app/components/GameSlot";
import GearSlots from "@/app/components/GearSlots";
import GuildSearchForm from "@/app/components/GuildSearchForm";
import { RaidNightList, RaidNightStage } from "@/app/components/RaidNights";
import { ForgeCoin, ForgeHammer } from "@/app/components/ForgeArt";
import GradeStamp from "@/app/components/GradeStamp";
import { TooltipFigure, UptimeFigure } from "@/app/components/GuideFigures";
import HomePanels from "@/app/components/HomePanels";
import { MissedTable } from "@/app/components/MissedBuffs";
import PlayerStage from "@/app/components/PlayerStage";
import PosterHeading from "@/app/components/PosterHeading";
import ProofCapsule from "@/app/components/ProofCapsule";
import RaidStage from "@/app/components/RaidStage";
import RotatingHeadline from "@/app/components/RotatingHeadline";
import { AuditStageLoading } from "@/app/components/ReportLoading";
import {
  type KnownRaider,
  PanelSkeleton,
  PlayerStageLoading,
  PlayerStageSkeleton,
  RaiderGridSkeleton,
} from "@/app/components/Skeletons";
import Stage from "@/app/components/Stage";
import StatHero from "@/app/components/StatHero";
import SupporterStage from "@/app/components/SupporterStage";
import { displayFont } from "@/app/fonts";
import { Button } from "@/components/ui/button";
import { CLASS_COLORS, classColor, type PerformanceGrade } from "@/lib/constants";
import { DEMO_AUDIT } from "@/lib/demo-audit";
import { GAME_PAGES } from "@/lib/games";
import type { RaidNight } from "@/lib/raid-nights";
import { DEMO_REPORT } from "@/lib/demo-report";
import { LOG_GUIDE_ICONS } from "@/lib/guides";
import { LOADING_NOTES } from "@/lib/loading-notes";
import type { RaidPrepResult } from "@/lib/raid-prep";
import { cn, spacedName } from "@/lib/utils";
import { ConsumablesSpecimen, ControlSpecimens, MotionSpecimens, SectionBar } from "./Specimens";

// A working page for whoever builds the next screen, not one for search: no
// canonical, no share card, and left out of app/sitemap.ts.
export const metadata: Metadata = {
  title: "Styleguide",
  description: "Every ParseForge token and component, drawn with the real thing.",
  alternates: { canonical: null },
  robots: { index: false, follow: false },
};

const GRADES: { grade: PerformanceGrade; from: string }[] = [
  { grade: "S", from: "95% and up" },
  { grade: "A", from: "75 to 94%" },
  { grade: "B", from: "50 to 74%" },
  { grade: "C", from: "25 to 49%" },
  { grade: "D", from: "Under 25%" },
];

// The example raid by class, since the audit it comes from doesn't name anyone.
const RAIDERS: KnownRaider[] = DEMO_AUDIT.raid.map(({ className }, id) => ({ id, name: className, type: className }));

// Five raiders from the example report, counted over two of its pulls: 12 and 23.
const SAMPLE_PREP: RaidPrepResult = {
  gameVersion: "tbc",
  pulls: 2,
  unrecorded: [],
  raiders: (
    [
      [17, "Mâyhêm", "Warrior", "Fury", "Physical", 2, 2, 2],
      [12, "Samkin", "Hunter", "BeastMastery", "Physical", 2, 0, 2],
      [23, "Threadonme", "Shaman", "Elemental", "Caster", 2, 1, 0],
      [15, "Ricoshams", "Shaman", "Restoration", "Healer", 0, 1, 0],
      [20, "Andelena", "Mage", "Arcane", "Caster", 0, 0, 0],
    ] as const
  ).map(([sourceId, name, className, spec, role, flask, food, weaponEnhancement]) => ({
    sourceId,
    name,
    className,
    spec,
    role,
    pulls: 2,
    missed: { flask, food, weaponEnhancement },
    totalMissed: flask + food + weaponEnhancement,
  })),
};

const COLOURS: { title: string; rule: string; tokens: string[] }[] = [
  {
    title: "Surfaces",
    rule: "The page, then one fill on it. Never a fill on a fill.",
    tokens: ["--background", "--panel", "--surface-1", "--surface-2", "--surface-3", "--stage"],
  },
  {
    title: "Action",
    rule: "One filled gold button per box. Gold also marks what is active.",
    tokens: ["--primary"],
  },
  {
    title: "Verdicts",
    rule: "Good, worth a look, bad. Never the only sign of which.",
    tokens: ["--status-good", "--status-warn", "--status-bad"],
  },
  {
    title: "You and them",
    rule: "You are blue and they are grey, in every comparison.",
    tokens: ["--status-info", "--muted-foreground"],
  },
  {
    title: "Percentiles",
    rule: "The game's item colors, for Warcraft Logs' ranking only.",
    tokens: ["--tier-artifact", "--tier-legendary", "--tier-epic", "--tier-rare", "--tier-uncommon", "--tier-common"],
  },
  {
    title: "Item quality",
    rule: "The frame around an item, and nothing else.",
    tokens: ["--quality-legendary", "--quality-epic", "--quality-rare", "--quality-uncommon"],
  },
];

// Samkin's damage on the example pull, against the top players'.
const SHARES = [
  { icon: "ability_whirlwind", name: "Auto Shot", you: 51.1, them: 28.8 },
  { icon: "ability_hunter_steadyshot", name: "Steady Shot", you: 47.7, them: 17.1 },
  { icon: "ability_hunter_quickshot", name: "Serpent Sting", you: 1.2, them: 0.2 },
  { icon: "ability_meleedamage", name: "Raptor Strike", you: 0, them: 7.1 },
];

const PLAIN_TYPE = [
  { name: "text-heading-lg", sample: "Nothing to fix in your prep" },
  { name: "text-heading", sample: "Cast efficiency" },
  { name: "text-heading-sm", sample: "Top 100 median" },
  { name: "text-body", sample: "45.9 casts a minute. Top players average 106.9." },
  { name: "text-caption", sample: "Percentiles come from Warcraft Logs." },
];

// Lines the site really had, and what they say now.
const REWRITES = [
  { before: "No flask or elixir detected", after: "No flask or elixir" },
  { before: "Significant casting downtime", after: "Long gaps between casts" },
  {
    before: "Here's what to look for in a tool, and what your logs can add.",
    after: "A good tool keeps the records, and your logs fill in the rest.",
  },
  {
    before: "Too many requests — please wait a moment and try again.",
    after: "Too many requests. Wait a moment and try again.",
  },
];

// Three nights to draw the parts with: the counts are made up, so no one's name is
// on them, and every link opens the example report.
const SSC = { zone: "SSC / TK", title: "SSC / TK", gameVersion: "tbc", owner: "", code: DEMO_REPORT.code } as const;
const SAMPLE_NIGHTS: RaidNight[] = [
  {
    startTime: 1788137880188,
    endTime: 1788137880188 + 11_520_000,
    others: [],
    main: {
      ...SSC,
      startTime: 1788137880188,
      endTime: 1788137880188 + 11_520_000,
      pulls: 11,
      kills: 7,
      bosses: [
        { encounterID: 100623, name: "Hydross the Unstable", kill: true, pulls: 2, bestPercent: null },
        { encounterID: 100624, name: "The Lurker Below", kill: true, pulls: 1, bestPercent: null },
        { encounterID: 100625, name: "Leotheras the Blind", kill: true, pulls: 3, bestPercent: null },
        { encounterID: 100626, name: "Fathom-Lord Karathress", kill: true, pulls: 1, bestPercent: null },
        { encounterID: 100730, name: "Al'ar", kill: true, pulls: 1, bestPercent: null },
        { encounterID: 100731, name: "Void Reaver", kill: true, pulls: 1, bestPercent: null },
        { encounterID: 100732, name: "High Astromancer Solarian", kill: true, pulls: 1, bestPercent: null },
        { encounterID: 100627, name: "Morogrim Tidewalker", kill: false, pulls: 1, bestPercent: 38.4 },
      ],
    },
  },
  {
    startTime: 1787705257101,
    endTime: 1787705257101 + 9_900_000,
    others: [],
    main: { ...SSC, startTime: 1787705257101, endTime: 1787705257101 + 9_900_000, pulls: 9, kills: 6, bosses: [] },
  },
  {
    startTime: 1787360519960,
    endTime: 1787360519960 + 5_400_000,
    others: [],
    main: { ...SSC, startTime: 1787360519960, endTime: 1787360519960 + 5_400_000, pulls: 6, kills: 0, bosses: [] },
  },
];

function Section({ id, title, rule, children }: { id: string; title: string; rule: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-8">
      <div className="space-y-3">
        <PosterHeading id={id} className="scroll-mt-24">
          {title}
        </PosterHeading>
        <p className="max-w-measure text-lg leading-relaxed text-muted-foreground">{rule}</p>
      </div>
      {children}
    </section>
  );
}

function Versus({ strike = false }: { strike?: boolean }) {
  return (
    <div className="space-y-3 text-sm">
      {(
        [
          { who: "You", dps: "439 DPS", percent: 13, kind: "you" },
          { who: "Top 100 median", dps: "3,304 DPS", percent: 100, kind: "them" },
        ] as const
      ).map(({ who, dps, percent, kind }, i) => (
        <div key={who} className="space-y-1.5">
          <p className="flex justify-between gap-3">
            <span>{who}</span>
            <span className="tabular-nums">{dps}</span>
          </p>
          <ComparisonBar percent={percent} kind={kind} strike={strike ? i : undefined} className="h-3" />
        </div>
      ))}
    </div>
  );
}

function ClassNames() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 font-medium">
      {Object.keys(CLASS_COLORS).map((name) => (
        <li key={name} style={{ color: classColor(name) }}>
          {spacedName(name)}
        </li>
      ))}
    </ul>
  );
}

export default function StyleguidePage() {
  return (
    <main className="space-y-24 py-10 sm:py-14 lg:space-y-32">
      <header className="space-y-6">
        <PosterHeading as="h1" size="poster">
          Paste a log &amp; fix your parse.
        </PosterHeading>
        <p className="max-w-measure text-lg leading-relaxed text-muted-foreground">
          Every token and component, drawn with the real thing. Change the theme in the header to check the other one.
        </p>
      </header>

      <Section
        id="stage"
        title="The stage"
        rule="One per screen, for the result the screen is about. It stays dark in both themes, lit by the raider's class."
      >
        <PlayerStage
          raider={{ name: "Samkin", type: "Hunter", icon: "Hunter-BeastMastery" }}
          fight={{ id: 23, name: "The Lurker Below", encounterID: 100624, kill: true, bossPercentage: 0, duration: 346_000 }}
          itemLevel={120}
        >
          <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-6 sm:gap-x-10">
                <StatHero value="439" unit="DPS" />
                <div className="flex flex-col items-center gap-3 max-sm:w-min">
                  <GradeStamp grade="C" size="lg" />
                  <p className="text-center text-sm text-stage-muted">Prep and play: 47%</p>
                </div>
              </div>
              <p className="text-lg">
                4th percentile. <span className="text-stage-muted">87% below the median of the top 100.</span>
              </p>
            </div>
            <div className="flex flex-col items-start gap-4 border-border max-lg:border-t max-lg:pt-8 lg:border-l lg:pl-10">
              <p className="text-sm font-semibold text-primary">Fix this first</p>
              <p className="text-3xl leading-tight font-semibold tracking-tight text-balance">
                Use a flask or both elixirs before the pull
              </p>
              <Button asChild variant="outline" className="press">
                <a href="#controls">See the buttons</a>
              </Button>
              <div className="mt-auto w-full pt-6">
                <Versus strike />
              </div>
            </div>
          </div>
        </PlayerStage>
        <RaidStage
          fight={{ name: "Hydross the Unstable", encounterID: 100623, kill: false, bossPercentage: 66.9, duration: 144_000 }}
          facts="2 tanks, 5 healers"
        >
          <p className="text-stage-muted">A wipe has no light. A kill is lit in gold.</p>
        </RaidStage>
        <SupporterStage />
        <Stage aria-label="A long number on the stage">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-6 sm:gap-x-10">
            <StatHero value="12,345" unit="HPS" />
            <GradeStamp grade="A" size="lg" />
            <p className="max-w-[24ch] text-stage-muted">
              No raider picked, so no light. A longer number shrinks to fit.
            </p>
          </div>
        </Stage>
        <FindingStage
          label="A finding from real logs"
          value={String(DEMO_AUDIT.raid.filter((r) => r.missing > 0).length)}
          unit={`of ${DEMO_AUDIT.raid.length} raiders`}
          finding="were missing an enchant."
          source="How a landing page opens: the count, what it counts, and whose log it was."
          picture={<RaidFrames raid={DEMO_AUDIT.raid} />}
        >
          <DemoReportLink tab="cla" placement="stage">
            Open this audit
          </DemoReportLink>
        </FindingStage>
      </Section>

      <Section
        id="opening"
        title="How home opens"
        rule="A capsule, a poster line whose end the hammer keeps changing, and a live result that changes by itself."
      >
        <div className="flex flex-wrap items-center gap-x-10 gap-y-8">
          <ProofCapsule
            label="A proof capsule"
            items={GAME_PAGES.map(({ href, icon, label }) => ({ href, icon, text: label }))}
          />
          <div className="forge-idle w-24">
            <ForgeCoin />
          </div>
          <div className="forge-idle w-24">
            <ForgeHammer />
          </div>
          <span className={cn(displayFont.variable, "type-logo text-gold-from")}>ParseForge</span>
        </div>
        <RotatingHeadline as="p" />
        <ExampleStage />
      </Section>

      <Section
        id="grades"
        title="Grades are struck"
        rule="A letter in metal is ParseForge's own grade, and each coin is better made than the one below it. A percentile keeps the game's item colors."
      >
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {GRADES.map(({ grade, from }) => (
            <li key={grade} className="panel flex flex-col items-center gap-4 text-center text-sm">
              <GradeStamp grade={grade} size="lg" />
              <span className="text-muted-foreground tabular-nums">{from}</span>
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap items-center gap-3">
          {GRADES.map(({ grade }) => (
            <GradeStamp key={grade} grade={grade} />
          ))}
          <span className="text-muted-foreground">In a row of results, at the small size.</span>
        </p>
      </Section>

      <Section
        id="panels"
        title="Panels hold one thing"
        rule="A fill sets a panel apart, and inside it there is one real piece of the product. Nothing filled goes inside."
      >
        <HomePanels as="h3" />
        <BentoPanel as="h3" title="Which class is it?">
          <ClassNames />
        </BentoPanel>
      </Section>

      <Section
        id="guild"
        title="A guild, night by night"
        rule="The newest raid night is the stage, lit in gold once something died. Every night opens its busiest log, with the others beside it."
      >
        <GuildSearchForm />
        <RaidNightStage night={SAMPLE_NIGHTS[0]} />
        <RaidNightList nights={SAMPLE_NIGHTS.slice(1)} />
      </Section>

      <Section
        id="game"
        title="Straight from the game"
        rule="Raiders know this interface by heart, so we borrow it. The art loads from Wowhead and Warcraft Logs, and every item is real."
      >
        <div className="grid gap-x-10 gap-y-12 lg:grid-cols-2">
          <div className="space-y-5">
            <div className="space-y-1">
              <h3 className="text-heading">Steps are an action bar</h3>
              <p className="text-sm text-muted-foreground">GameSlot, size bar. Iron at rest, gold when lit.</p>
            </div>
            <div className="grid max-w-[31rem] grid-cols-7 gap-1.5 sm:gap-2">
              {LOG_GUIDE_ICONS.map((icon, i) => (
                <GameSlot key={icon} icon={icon} size="bar" hotkey={i + 1} lit={i === 1} className="[--slot:4rem]" />
              ))}
            </div>
            <p className="flex items-center gap-3 text-sm text-muted-foreground">
              <GameSlot icon="inv_scroll_07" size="lg" />
              <GameSlot icon="inv_scroll_07" />
              <GameSlot icon="inv_scroll_07" size="sm" />
              <GameSlot icon="classicon_druid" count={2} />
              For a title, a section and a line of text, and a count in the corner.
            </p>
            <p className="flex items-center gap-3 text-sm text-muted-foreground">
              <BossIcon id={3337} />
              <BossIcon id={251084} />
              <BossIcon id={100624} />
              <BossIcon id={0} />
              BossIcon, for a list of bosses. A skull for one nobody has drawn.
            </p>
          </div>
          <div className="space-y-5">
            <div className="space-y-1">
              <h3 className="text-heading">A flagged item is a tooltip</h3>
              <p className="text-sm text-muted-foreground">Dark in both themes, as in the game.</p>
            </div>
            <TooltipFigure />
          </div>
          <div className="space-y-5">
            <div className="space-y-1">
              <h3 className="text-heading">Buffs are icons with a bar</h3>
              <p className="text-sm text-muted-foreground">The word beside the bar is the verdict.</p>
            </div>
            <UptimeFigure />
          </div>
          <div className="space-y-5">
            <div className="space-y-1">
              <h3 className="text-heading">Gear is the character pane</h3>
              <p className="text-sm text-muted-foreground">Gold is what the picture points out. The rest is dimmed.</p>
            </div>
            <GearSlots gameVersion="forever" newSlots={[1]} />
          </div>
        </div>
        <div className="space-y-5">
          <div className="space-y-1">
            <h3 className="text-heading">Sections are an action bar</h3>
            <p className="text-sm text-muted-foreground">
              TabsList, variant bar. The open one is gold, and every one has its word.
            </p>
          </div>
          <SectionBar />
        </div>
        <div className="space-y-5">
          <div className="space-y-1">
            <h3 className="text-heading">What a frame says</h3>
            <p className="text-sm text-muted-foreground">
              An item wears its quality. Grey is for what a raider doesn&apos;t have.
            </p>
          </div>
          <ul className="flex flex-wrap gap-x-8 gap-y-4 text-sm">
            {(
              [
                { icon: "inv_gauntlets_25", text: "Epic gloves", quality: "epic" },
                { icon: "inv_helmet_19", text: "Rare helm", quality: "rare" },
                { icon: "ability_warrior_battleshout", text: "No Battle Shout", dim: true },
                { icon: "trade_blacksmithing", text: "Loading", cooldown: true },
              ] as const
            ).map(({ text, ...slot }) => (
              <li key={text} className="flex items-center gap-3">
                <GameSlot {...slot} />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-5">
          <div className="space-y-1">
            <h3 className="text-heading">Consumables go by what they do</h3>
            <p className="text-sm text-muted-foreground">
              CLAConsumables. Red is for what nobody should raid without. A stat left out is grey.
            </p>
          </div>
          <ConsumablesSpecimen />
        </div>
        <div className="space-y-5">
          <div className="space-y-1">
            <h3 className="text-heading">A habit is a count over pulls</h3>
            <p className="text-sm text-muted-foreground">
              MissedBuffs. The most missed first, red from half of their pulls.
            </p>
          </div>
          <MissedTable data={SAMPLE_PREP} pulls="both pulls" />
        </div>
        <BentoPanel as="h3" title="Share of damage">
          <ul className={COMPARISON_LIST}>
            {SHARES.map(({ name, you, them, icon }) => (
              <ComparisonRow key={name} icon={icon} name={name} you={you} them={them} dim={you === 0} />
            ))}
          </ul>
        </BentoPanel>
        <div className="grid gap-5 md:grid-cols-2">
          <BentoPanel as="h3" title="What counts">
            <WaysFigure
              rows={[
                { icons: ["inv_potion_127", "inv_potion_155"], label: "Battle and guardian elixirs", mark: "good" },
                { icons: ["inv_potion_127", null], label: "Just one elixir", mark: "bad" },
              ]}
            />
          </BentoPanel>
          <BentoPanel as="h3" title="Pull by pull">
            <PullsFigure icon="inv_misc_food_60" />
          </BentoPanel>
          <BentoPanel as="h3" title="Who has it">
            <BuffsFigure
              buffs={[
                { icon: "ability_warrior_battleshout", name: "Battle Shout", note: "Up", mark: "good" },
                { icon: "spell_holy_wordfortitude", name: "Fortitude", note: "Not recorded", mark: "unknown" },
              ]}
            />
          </BentoPanel>
          <BentoPanel as="h3" title="Points spent">
            <TalentsFigure
              builds={[
                {
                  talents: [
                    { icon: "ability_rogue_eviscerate", name: "Cruelty", points: "5/5" },
                    { icon: "ability_ghoulfrenzy", name: "Flurry", points: "1/3", short: true },
                    { icon: "ability_searingarrow", name: "Impale", points: "2/2" },
                  ],
                },
              ]}
            />
          </BentoPanel>
        </div>
      </Section>

      <Section
        id="type"
        title="Loud once, then plain"
        rule="Archivo italic is for lines like this one and for the hero number. Everything else is Geist, upright."
      >
        <dl className="divide-y divide-border border-y border-border">
          <div className="space-y-3 py-6">
            <dt className="font-mono text-sm text-muted-foreground">PosterHeading, size poster</dt>
            <dd>
              <PosterHeading as="p" size="poster">
                Go again.
              </PosterHeading>
            </dd>
          </div>
          <div className="space-y-3 py-6">
            <dt className="font-mono text-sm text-muted-foreground">PosterHeading, size chapter</dt>
            <dd>
              <PosterHeading as="p">Who do I talk to?</PosterHeading>
            </dd>
          </div>
          {PLAIN_TYPE.map(({ name, sample }) => (
            <div key={name} className="grid items-baseline gap-x-6 gap-y-1 py-4 sm:grid-cols-[14rem_1fr]">
              <dt className="font-mono text-sm text-muted-foreground">{name}</dt>
              <dd className={name}>{sample}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section
        id="color"
        title="Color has a job"
        rule="Each one means a single thing. A color with no job on a screen stays off it."
      >
        <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2">
          {COLOURS.map(({ title, rule, tokens }) => (
            <div key={title} className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-heading">{title}</h3>
                <p className="text-sm text-muted-foreground">{rule}</p>
              </div>
              <ul className="space-y-2">
                {tokens.map((token) => (
                  <li key={token} className="flex items-center gap-3 font-mono text-sm">
                    <span
                      aria-hidden
                      className="h-8 w-16 shrink-0 rounded-md ring-1 ring-field ring-inset"
                      style={{ background: `var(${token})` }}
                    />
                    {token}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-heading">Classes</h3>
              <p className="text-sm text-muted-foreground">
                A raider&apos;s name. On a page, in a panel and on the stage.
              </p>
            </div>
            <ClassNames />
            <div className="panel p-5">
              <ClassNames />
            </div>
            <Stage aria-label="Class colors on the stage" className="p-5">
              <ClassNames />
            </Stage>
          </div>
        </div>
      </Section>

      <Section
        id="motion"
        title="The answer is never late"
        rule="Everything is readable on the first paint. Motion marks what just arrived, once, and never holds it back."
      >
        <MotionSpecimens />
      </Section>

      <Section
        id="loading"
        title="Loading looks like work"
        rule="The hammer strikes a blank coin, and the grade is stamped when the result lands. Everything already known is on the page: the boss, the raiders, their class. The rest is the result's own boxes, empty, so nothing moves when it lands."
      >
        <Stage className="sm:p-8 lg:p-10">
          <AuditStageLoading raiders={RAIDERS}>
            <ForgeLoading notes={LOADING_NOTES.audit} className="lg:flex-col lg:items-start">
              Checking buffs and gear.
            </ForgeLoading>
          </AuditStageLoading>
        </Stage>
        {/* A raider before the report has named them: the result's boxes, empty. */}
        <PlayerStageSkeleton>
          <PlayerStageLoading>
            <ForgeLoading notes={LOADING_NOTES.report}>Opening the log.</ForgeLoading>
          </PlayerStageLoading>
        </PlayerStageSkeleton>
        <div className="panel">
          <RaiderGridSkeleton raiders={RAIDERS.slice(0, 6)} />
        </div>
        <PanelSkeleton />
      </Section>

      <Section
        id="words"
        title="Say it out loud"
        rule="If you wouldn't say it to a raider on voice, rewrite it. These are lines the site had, and what they say now."
      >
        <dl className="divide-y divide-border border-y border-border">
          {REWRITES.map(({ before, after }) => (
            <div key={after} className="grid gap-x-10 gap-y-1 py-4 sm:grid-cols-2">
              <dt className="flex items-start gap-2 text-muted-foreground">
                <X aria-label="Before" className="mt-1 size-4 shrink-0 text-status-bad" />
                {before}
              </dt>
              <dd className="flex items-start gap-2 font-medium">
                <Check aria-label="Now" className="mt-1 size-4 shrink-0 text-status-good" />
                {after}
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section
        id="controls"
        title="Verb first"
        rule="A button says what happens next, in one to three words. An error says what went wrong and what to do."
      >
        <ControlSpecimens />
      </Section>

      {/* The consumables table links to Wowhead, like a report does. */}
      <Script src="https://wow.zamimg.com/js/tooltips.js" strategy="lazyOnload" />
    </main>
  );
}
