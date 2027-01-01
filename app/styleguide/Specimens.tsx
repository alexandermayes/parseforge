"use client";

import { useState, type ReactNode } from "react";
import { Link2, RotateCcw } from "lucide-react";
import CLAConsumables from "@/app/components/CLAConsumables";
import ComparisonBar from "@/app/components/ComparisonBar";
import CopyButton from "@/app/components/CopyButton";
import GameSlot from "@/app/components/GameSlot";
import GradeStamp from "@/app/components/GradeStamp";
import Hint from "@/app/components/Hint";
import LoadError from "@/app/components/LoadError";
import LoadingStatus from "@/app/components/LoadingStatus";
import RollingStat from "@/app/components/RollingStat";
import Stage from "@/app/components/Stage";
import StatHero from "@/app/components/StatHero";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api-error";
import type { CLAConsumableNeed, CLAPlayerResult, CLAUsedConsumable, ConsumableNeedKey } from "@/lib/cla-types";
import { ART } from "@/lib/game-art";

const STRIKES = [43, 57, 84, 33, 6];

const SECTIONS = [
  { value: "damage", label: "Damage", says: "439 DPS, and where it came from." },
  { value: "gear", label: "Gear", says: "Three slots without an enchant." },
  { value: "talents", label: "Talents", says: "The closest top build, tree by tree." },
  { value: "buffs", label: "Buffs", says: "What top players had up and you didn't." },
  { value: "casts", label: "Casts", says: "45.9 casts a minute." },
] as const;

/** The sections of a raider's report. Opening one is the Switch in the motion table. */
export function SectionBar() {
  return (
    <Tabs defaultValue="damage">
      <TabsList variant="bar" aria-label="Example sections" className="max-w-2xl">
        {SECTIONS.map(({ value, label }) => (
          <TabsTrigger key={value} value={value}>
            <GameSlot icon={ART[value]} />
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {SECTIONS.map(({ value, says }) => (
        <TabsContent key={value} value={value} className="animate-switch">
          {says}
        </TabsContent>
      ))}
    </Tabs>
  );
}

const need = (key: ConsumableNeedKey, label: string, expected = false): CLAConsumableNeed => ({
  key,
  label,
  expected,
  example: null,
});
const used = (item: Omit<CLAUsedConsumable, "fightIds" | "outdoneBy">, outdoneBy: string | null = null) => ({
  ...item,
  fightIds: [1],
  outdoneBy,
});
const raider = (
  sourceId: number,
  className: string,
  spec: string,
  needs: CLAConsumableNeed[],
  items: CLAUsedConsumable[],
): CLAPlayerResult => ({
  sourceId,
  name: `Example ${className}`,
  className,
  spec,
  role: "Physical",
  fightData: [{ fightId: 1 }] as CLAPlayerResult["fightData"],
  gearIssues: [],
  gearSnapshot: [],
  classBuffs: [],
  talentIssue: null,
  consumableCheck: { needs, used: items },
});

const MONGOOSE = used({
  name: "Elixir of the Mongoose",
  spellId: 17538,
  icon: "inv_potion_32",
  category: "elixir",
  gives: "25 agility, 2% crit",
  covers: ["agility", "crit"],
});

/** One raider with an elixir that adds nothing, and one who came with nothing. */
export function ConsumablesSpecimen() {
  return (
    <CLAConsumables
      gameVersion="forever"
      selectedFightId="all"
      players={[
        raider(
          1,
          "Hunter",
          "BeastMastery",
          [
            need("flask", "Flask", true),
            need("agility", "Agility"),
            need("crit", "Crit"),
            need("food", "Food", true),
            need("weapon", "Weapon buff", true),
          ],
          [
            MONGOOSE,
            used(
              {
                name: "Elixir of Greater Agility",
                spellId: 11334,
                icon: "inv_potion_94",
                category: "elixir",
                gives: "25 agility",
                covers: ["agility"],
              },
              MONGOOSE.name,
            ),
            used({ name: "Well Fed", spellId: 0, icon: ART.food, category: "food", gives: "", covers: ["food"] }),
          ],
        ),
        raider(
          2,
          "Mage",
          "Frost",
          [
            need("flask", "Flask", true),
            need("spellPower", "Spell power"),
            need("crit", "Crit"),
            need("food", "Food", true),
            need("weapon", "Weapon buff", true),
          ],
          [],
        ),
      ]}
    />
  );
}

// The example pull's Hunter and Priest, as if somebody went from one to the other.
const TICK = [
  { value: 439, unit: "DPS" },
  { value: 671, unit: "HPS" },
];

function Moment({ name, rule, children }: { name: string; rule: string; children: ReactNode }) {
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h3 className="text-heading">{name}</h3>
        <p className="text-sm text-muted-foreground">{rule}</p>
      </div>
      {children}
    </div>
  );
}

export function MotionSpecimens() {
  const [run, setRun] = useState(0);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button variant="outline" onClick={() => setRun(run + 1)}>
          <RotateCcw aria-hidden />
          Play again
        </Button>
        <p className="text-sm text-muted-foreground motion-safe:hidden">
          Your device asks for less motion, so nothing here will move.
        </p>
      </div>
      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-2">
        <Moment name="Stamp" rule="A grade and its number land. Once per result.">
          <Stage key={run} aria-label="Stamp">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-6 sm:gap-x-10">
              <StatHero value="439" unit="DPS" />
              <GradeStamp grade="C" size="lg" />
            </div>
          </Stage>
        </Moment>
        <div className="space-y-12">
          <Moment name="Strike" rule="Bars grow to their value. The figures beside them don't move.">
            <ul key={run} className="space-y-3">
              {STRIKES.map((percent, i) => (
                <li key={percent} className="flex items-center gap-3 text-sm tabular-nums">
                  <ComparisonBar percent={percent} kind="you" strike={i} />
                  <span className="w-10 text-right">{percent}%</span>
                </li>
              ))}
            </ul>
          </Moment>
          <Moment name="Tick" rule="The number rolls when the raider changes, and never the first time.">
            <Stage aria-label="Tick">
              <RollingStat {...TICK[run % 2]} from={run === 0 ? null : TICK[(run + 1) % 2].value} />
            </Stage>
          </Moment>
          <Moment name="Arrive" rule="A result settles into the place its loading screen kept. For less motion it fades in and stays put.">
            <div key={run} className="settle panel space-y-1 p-5">
              <p className="text-heading">{SECTIONS[1].label}</p>
              <p className="text-sm text-muted-foreground">{SECTIONS[1].says}</p>
            </div>
          </Moment>
          <Moment name="Press" rule="Color on hover, and a little give when pressed.">
            <Button className="press">Press and hold</Button>
          </Moment>
        </div>
      </div>
    </div>
  );
}

export function ControlSpecimens() {
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center gap-3">
        <Button>Analyze</Button>
        <Button variant="outline">View casts</Button>
        <Button variant="ghost">Cancel</Button>
        <CopyButton size="default" variant="outline" icon={<Link2 aria-hidden />} getText={() => window.location.href}>
          Copy link
        </CopyButton>
        <span className="inline-flex items-center gap-1 text-sm">
          Prep and play
          <Hint label="About this score">How closely prep and casts match the top players&apos;.</Hint>
        </span>
      </div>
      <p className="flex flex-wrap gap-2">
        <Badge variant="status_bad">High</Badge>
        <Badge variant="status_warn">Medium</Badge>
        <Badge variant="status_good">Kill</Badge>
        <Badge variant="status_info">New</Badge>
      </p>
      <LoadingStatus>Reading the pull.</LoadingStatus>
      <LoadError
        error={new ApiError("private", { status: 403, kind: "private" })}
        onRetry={() => {}}
        logUrl="https://www.warcraftlogs.com"
      />
    </div>
  );
}
