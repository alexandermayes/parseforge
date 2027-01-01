"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import posthog from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { auditSummary } from "@/lib/audit-summary";
import type { CLAResult } from "@/lib/cla-types";
import { classColor } from "@/lib/constants";
import { ART, classIcon } from "@/lib/game-art";
import { LOADING_NOTES } from "@/lib/loading-notes";
import type { Pull } from "@/lib/pull-label";
import { useUrlTabState } from "@/lib/use-url-tab-state";
import AuditStage, { AuditFinding } from "./AuditStage";
import BentoPanel from "./BentoPanel";
import CLABuffComparison from "./CLABuffComparison";
import CLABuffTable from "./CLABuffTable";
import CLAClassBuffs from "./CLAClassBuffs";
import CLAConsumables from "./CLAConsumables";
import { CLAGearIssuesView, CLAGearListing } from "./CLAGearIssues";
import GameSlot from "./GameSlot";
import Hint from "./Hint";
import ForgeLoading from "./ForgeLoading";
import { type KnownRaider, PanelSkeleton, RaidFramesSkeleton } from "./Skeletons";
import StagePull from "./StagePull";

const SECTIONS = ["buffs", "gear-issues", "gear-listing", "class-buffs", "buff-comparison"] as const;
type Section = (typeof SECTIONS)[number];

const SECTION: Record<Section, { icon: string; label: string }> = {
  // "buffs" is in links people have shared, so the key stays.
  buffs: { icon: ART.flask, label: "Consumables" },
  "gear-issues": { icon: ART.enchants, label: "Gear issues" },
  "gear-listing": { icon: ART.gear, label: "All gear" },
  "class-buffs": { icon: ART.buffs, label: "Class buffs" },
  "buff-comparison": { icon: ART.kills, label: "Kill by kill" },
};

/** How many kills an average covers, and that it isn't all of them when it isn't. */
function killsText(killCount: number, totalKills: number): string {
  if (killCount < totalKills) return `the first ${killCount} of ${totalKills} boss kills`;
  return killCount === 2 ? "both boss kills" : `all ${killCount} boss kills`;
}

export default function CLAView({
  data,
  fight,
  raiders,
  raidSize,
  showingKills,
  killCount,
  totalKills,
  onShowAllKills,
  onShowPull,
}: {
  /** Null while it loads. */
  data: CLAResult | null;
  fight: Pull | null;
  /** Who was in the pull, which is known before the audit is. */
  raiders?: readonly KnownRaider[];
  /** How many places to keep for them until then. */
  raidSize?: number;
  /** The numbers are averages over every kill. */
  showingKills: boolean;
  killCount: number;
  totalKills: number;
  onShowAllKills: () => void;
  onShowPull: () => void;
}) {
  const [section, setSection] = useUrlTabState<Section>("clatab", "buffs", SECTIONS);
  const [openRaider, setOpenRaider] = useState<number | null>(null);
  const [jump, setJump] = useState<{ to: Section } | null>(null);
  const lastJump = useRef(jump);
  const sectionsRef = useRef<HTMLDivElement>(null);
  const summary = useMemo(() => data && auditSummary(data), [data]);
  const kills = killsText(killCount, totalKills);

  const openSection = (next: Section) => {
    setSection(next);
    posthog.capture("report_section_opened", { tab: "cla", section: next });
  };
  /** From the stage to a section below it, or to the raider's open row in one. */
  const goTo = (next: Section) => {
    openSection(next);
    setJump({ to: next });
  };
  // The address bar decides which section is open, and a section fills itself one
  // render after it opens, so both have to happen first.
  useEffect(() => {
    if (!jump || jump === lastJump.current || jump.to !== section) return;
    lastJump.current = jump;
    requestAnimationFrame(() => {
      const panel = sectionsRef.current?.querySelector<HTMLElement>('[role="tabpanel"][data-state="active"]');
      const row = panel?.querySelector<HTMLElement>('button[aria-expanded="true"]');
      (row ?? panel)?.focus({ preventScroll: true });
      (row ?? sectionsRef.current)?.scrollIntoView({ block: "start" });
    });
  }, [jump, section]);

  const stage = (
    <AuditStage
      pull={
        showingKills ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-3">
              <GameSlot icon={ART.kills} />
              <p className="font-medium first-letter:uppercase">{kills}</p>
              <Hint label="About these numbers">
                Uptimes are averages. Each raider counts only the kills they were in, and their gear is from the first.
              </Hint>
            </div>
            <Button variant="outline" onClick={onShowPull}>
              <ArrowLeft aria-hidden />
              Back to one pull
            </Button>
          </div>
        ) : (
          fight && <StagePull fight={fight} />
        )
      }
    >
      {!data || !summary ? (
        // Laid out as `AuditFinding` is, with every raider already in their place.
        <div className="grid min-h-80 items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <ForgeLoading
            key={showingKills ? "kills" : fight?.id}
            notes={LOADING_NOTES.audit}
            className="lg:flex-col lg:items-start"
          >
            {showingKills ? `Checking buffs and gear on ${killCount} boss kills.` : "Checking buffs and gear."}
          </ForgeLoading>
          <RaidFramesSkeleton raiders={raiders} size={raidSize} />
        </div>
      ) : summary.raiders.length === 0 ? (
        <div className="space-y-1">
          <p className="text-heading-lg">
            No buffs or gear in the log for {showingKills ? "these kills" : "this pull"}
          </p>
          <p className="text-stage-muted">Pick another pull above.</p>
        </div>
      ) : (
        <AuditFinding
          summary={summary}
          gameVersion={data.gameVersion}
          anyKill={showingKills}
          onShowConsumables={() => goTo("buffs")}
          onPickRaider={(sourceId) => {
            setOpenRaider(sourceId);
            goTo("gear-issues");
          }}
        />
      )}
    </AuditStage>
  );
  if (!data) {
    return (
      <div className="space-y-5">
        {stage}
        <PanelSkeleton rows={5} />
      </div>
    );
  }
  if (!summary || summary.raiders.length === 0) return stage;

  const unspent = data.players.filter((p) => p.talentIssue);

  return (
    <div className="space-y-5">
      {stage}

      <Tabs
        ref={sectionsRef}
        value={section}
        onValueChange={(v) => openSection(v as Section)}
        activationMode="manual"
        className="gap-5 pt-5"
      >
        <TabsList variant="bar" aria-label="Audit sections" className="max-w-2xl">
          {SECTIONS.map((key) => (
            <TabsTrigger key={key} value={key}>
              <GameSlot icon={SECTION[key].icon} />
              {SECTION[key].label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="buffs" className="animate-switch space-y-5">
          <CLAConsumables
            players={data.players}
            selectedFightId={showingKills || !fight ? "all" : fight.id}
            gameVersion={data.gameVersion}
          />
          <CLABuffTable
            players={data.players}
            selectedFightId={showingKills || !fight ? "all" : fight.id}
            gameVersion={data.gameVersion}
          />
        </TabsContent>
        <TabsContent value="gear-issues" className="animate-switch">
          <CLAGearIssuesView
            players={data.players}
            gameVersion={data.gameVersion}
            openRaider={openRaider}
            onOpenRaider={setOpenRaider}
          />
        </TabsContent>
        <TabsContent value="gear-listing" className="animate-switch">
          <CLAGearListing players={data.players} gameVersion={data.gameVersion} />
        </TabsContent>
        <TabsContent value="class-buffs" className="animate-switch">
          <CLAClassBuffs players={data.players} gameVersion={data.gameVersion} />
        </TabsContent>
        <TabsContent value="buff-comparison" className="animate-switch">
          {showingKills ? (
            <CLABuffComparison players={data.players} fights={data.fights} />
          ) : (
            <BentoPanel
              as="h3"
              title="Who stays buffed all night"
              action={killCount > 1 && <Button onClick={onShowAllKills}>Check {kills}</Button>}
            >
              <p className="text-muted-foreground">
                {killCount > 1
                  ? "Everyone's flasks and food on every kill."
                  : "This needs at least two boss kills, and this log has fewer."}
              </p>
            </BentoPanel>
          )}
        </TabsContent>
      </Tabs>

      {unspent.length > 0 && (
        <BentoPanel as="h3" title="Unspent talent points">
          <ul className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {unspent.map((p) => (
              <li key={p.sourceId} className="flex items-center gap-3">
                <GameSlot icon={classIcon(p.className)} />
                <div className="min-w-0">
                  <p className="truncate font-medium" style={{ color: classColor(p.className) }}>
                    {p.name}
                  </p>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {p.talentIssue!.expected - p.talentIssue!.actual} of {p.talentIssue!.expected} unspent
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </BentoPanel>
      )}
    </div>
  );
}
