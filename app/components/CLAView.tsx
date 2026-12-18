"use client";

import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CLAResult } from "@/lib/cla-types";
import { useUrlTabState } from "@/lib/use-url-tab-state";
import { classColor } from "@/lib/constants";
import CLABuffTable from "./CLABuffTable";
import { CLAGearIssuesView, CLAGearListing } from "./CLAGearIssues";
import CLAClassBuffs from "./CLAClassBuffs";
import CLABuffComparison from "./CLABuffComparison";
import Hint from "./Hint";

const SECTIONS = ["buffs", "gear-issues", "gear-listing", "class-buffs", "buff-comparison"] as const;
type Section = (typeof SECTIONS)[number];

/** How many kills an average covers, and that it isn't all of them when it isn't. */
function killsText(killCount: number, totalKills: number): string {
  return killCount < totalKills ? `the first ${killCount} of ${totalKills} boss kills` : killCount === 2 ? "both boss kills" : `all ${killCount} boss kills`;
}

export function CLALoading({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-5">
      {children}
      <Skeleton aria-hidden className="h-[30rem]" />
    </div>
  );
}

export default function CLAView({
  data,
  fightId,
  pullText,
  killCount,
  totalKills,
  onShowAllKills,
  onShowPull,
}: {
  data: CLAResult;
  /** "all" when the numbers are averages over every kill. */
  fightId: number | "all" | null;
  pullText: string | null;
  killCount: number;
  totalKills: number;
  onShowAllKills: () => void;
  onShowPull: () => void;
}) {
  const [section, setSection] = useUrlTabState<Section>("clatab", "buffs", SECTIONS);
  const showingKills = fightId === "all";
  const kills = killsText(killCount, totalKills);
  const unspent = data.players.filter((p) => p.talentIssue);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight">Buff &amp; gear audit</h2>
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            {showingKills ? `Averaged over ${kills}` : pullText}
            {showingKills && (
              <Hint label="About these averages">Each raider counts only the kills they were in.</Hint>
            )}
          </p>
        </div>
        {showingKills && (
          <Button variant="outline" size="sm" onClick={onShowPull} className="h-auto min-h-9 max-w-full whitespace-normal">
            <ArrowLeft aria-hidden />
            <span className="min-w-0 text-left">Back to {pullText ?? "the pull"}</span>
          </Button>
        )}
      </div>

      <Tabs value={section} onValueChange={(v) => setSection(v as Section)} activationMode="manual">
        <TabsList variant="section" aria-label="Audit sections">
          <TabsTrigger value="buffs">Consumables</TabsTrigger>
          <TabsTrigger value="gear-issues">Gear issues</TabsTrigger>
          <TabsTrigger value="gear-listing">All gear</TabsTrigger>
          <TabsTrigger value="class-buffs">Class buffs</TabsTrigger>
          <TabsTrigger value="buff-comparison">Buff comparison</TabsTrigger>
        </TabsList>

        {showingKills && (section === "gear-issues" || section === "gear-listing") && (
          <p className="text-sm text-muted-foreground">
            Gear from each raider&apos;s first kill.
          </p>
        )}

        <TabsContent value="buffs">
          <CLABuffTable players={data.players} selectedFightId={fightId ?? "all"} gameVersion={data.gameVersion} />
        </TabsContent>
        <TabsContent value="gear-issues">
          <CLAGearIssuesView players={data.players} gameVersion={data.gameVersion} />
        </TabsContent>
        <TabsContent value="gear-listing">
          <CLAGearListing players={data.players} gameVersion={data.gameVersion} />
        </TabsContent>
        <TabsContent value="class-buffs">
          <CLAClassBuffs players={data.players} gameVersion={data.gameVersion} />
        </TabsContent>
        <TabsContent value="buff-comparison">
          {showingKills ? (
            <CLABuffComparison players={data.players} fights={data.fights} />
          ) : (
            <div className="surface-card max-w-2xl space-y-4 p-4 sm:p-5">
              <div className="space-y-1">
                <h3 className="text-heading">See who stays buffed all night</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {killCount > 1
                    ? `Everyone's consumables across ${kills}.`
                    : "This needs at least two boss kills, and this log has fewer."}
                </p>
              </div>
              {killCount > 1 && <Button onClick={onShowAllKills}>Check {kills}</Button>}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {unspent.length > 0 && (
        <section aria-labelledby="talents-heading" className="surface-card space-y-2 p-4 sm:p-5">
          <h3 id="talents-heading" className="text-heading">
            Unspent talent points
          </h3>
          <ul className="space-y-1 text-sm">
            {unspent.map((p) => (
              <li key={p.sourceId}>
                <span className="font-medium" style={{ color: classColor(p.className) }}>
                  {p.name}
                </span>{" "}
                has {p.talentIssue!.expected - p.talentIssue!.actual} of {p.talentIssue!.expected} points unspent
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
