"use client";

import type { CLAResult } from "@/lib/cla-types";
import { useUrlTabState } from "@/lib/use-url-tab-state";
import { classColor } from "@/lib/constants";
import { formatFightTime } from "@/lib/utils";
import CLABuffTable from "./CLABuffTable";
import { CLAGearIssuesView, CLAGearListing } from "./CLAGearIssues";
import CLAClassBuffs from "./CLAClassBuffs";
import CLABuffComparison from "./CLABuffComparison";

type CLASubTab = "buffs" | "gear-issues" | "gear-listing" | "class-buffs" | "buff-comparison";

interface Props {
  data: CLAResult;
  selectedFightId: number | "all";
  onCheckAllKills?: () => void;
}

export function CLALoading() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="h-6 w-64 bg-muted rounded" />
      <div className="h-[400px] bg-muted/50 rounded-lg" />
    </div>
  );
}

const CLA_SUB_TABS: readonly CLASubTab[] = [
  "buffs",
  "gear-issues",
  "gear-listing",
  "class-buffs",
  "buff-comparison",
];

export default function CLAView({ data, selectedFightId, onCheckAllKills }: Props) {
  // Deep-linked sub-tab (shared links land on the right CLA section).
  const [subTab, setSubTab] = useUrlTabState("clatab", "buffs", CLA_SUB_TABS);

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Sub-tab switcher */}
      <div className="glass flex flex-wrap gap-1 p-1 rounded-lg w-fit">
        {([
          { key: "buffs" as const, label: "Buff / Consumable Tracking" },
          { key: "gear-issues" as const, label: "Gear Issues" },
          { key: "gear-listing" as const, label: "Gear Listing" },
          { key: "class-buffs" as const, label: "Class Buffs" },
          { key: "buff-comparison" as const, label: "Buff Comparison" },
        ]).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setSubTab(key)}
            aria-pressed={subTab === key}
            className={`relative px-3 py-1 rounded-md text-sm font-medium transition-all duration-200 ${
              subTab === key
                ? "bg-surface-2 text-foreground shadow-sm tab-active-gold"
                : "text-muted-foreground hover:text-foreground hover:bg-surface-3"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Fight info header */}
      {selectedFightId === "all" ? (
        <p className="text-body text-muted-foreground">
          Averages across {data.fights.length} boss kill{data.fights.length > 1 ? "s" : ""}
        </p>
      ) : (
        (() => {
          const fight = data.fights.find((f) => f.id === selectedFightId);
          if (!fight) return null;
          return (
            <p className="text-body text-muted-foreground">
              {fight.name} &middot; {formatFightTime(fight.duration)}
            </p>
          );
        })()
      )}

      {/* Sub-tab content */}
      {subTab === "buffs" && (
        <CLABuffTable
          players={data.players}
          selectedFightId={selectedFightId}
          gameVersion={data.gameVersion}
        />
      )}

      {subTab === "gear-issues" && (
        <CLAGearIssuesView
          players={data.players}
          gameVersion={data.gameVersion}
        />
      )}

      {subTab === "gear-listing" && (
        <CLAGearListing
          players={data.players}
          gameVersion={data.gameVersion}
        />
      )}

      {subTab === "class-buffs" && (
        <CLAClassBuffs
          players={data.players}
          gameVersion={data.gameVersion}
        />
      )}

      {subTab === "buff-comparison" && (
        <CLABuffComparison
          players={data.players}
          fights={data.fights}
          onCheckAllKills={onCheckAllKills}
        />
      )}

      {/* Talent warnings */}
      {data.players.some((p) => p.talentIssue) && (
        <div className="glass rounded-lg p-3 space-y-1">
          <h3 className="text-xs font-medium text-status-warn">Unspent Talent Points</h3>
          {data.players
            .filter((p) => p.talentIssue)
            .map((p) => (
              <p key={p.sourceId} className="text-sm">
                <span className="font-medium" style={{ color: classColor(p.className) }}>
                  {p.name}
                </span>
                <span className="text-muted-foreground ml-1">
                  — {p.talentIssue!.expected - p.talentIssue!.actual} unspent ({p.talentIssue!.actual}/{p.talentIssue!.expected})
                </span>
              </p>
            ))}
        </div>
      )}
    </div>
  );
}
