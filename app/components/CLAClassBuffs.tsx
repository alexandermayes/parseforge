"use client";

import { useMemo, useState } from "react";
import type { CLAPlayerResult, CLAClassBuff } from "@/lib/cla-types";
import { getGameVersion, type GameVersionId } from "@/lib/game-versions";
import PlayerAccordionRow from "./PlayerAccordionRow";

const SEVERITY_STYLE: Record<CLAClassBuff["severity"], { icon: string; text: string; row: string }> = {
  ok: { icon: "✓", text: "text-status-good", row: "" },
  missing: { icon: "✗", text: "text-status-bad", row: "border-status-bad/30 bg-status-bad/5" },
  warning: { icon: "⚠", text: "text-status-warn", row: "border-status-warn/30 bg-status-warn/5" },
  unknown: { icon: "?", text: "text-muted-foreground", row: "" },
};

function summarize(buffs: CLAClassBuff[]): { missing: number; warning: number; unknown: number } {
  const count = (severity: CLAClassBuff["severity"]) =>
    buffs.filter((b) => b.severity === severity).length;
  return { missing: count("missing"), warning: count("warning"), unknown: count("unknown") };
}

interface Props {
  players: CLAPlayerResult[];
  gameVersion: GameVersionId;
}

export default function CLAClassBuffs({ players, gameVersion }: Props) {
  const { recordsPrePullBuffs, label } = getGameVersion(gameVersion);
  const [expandedPlayer, setExpandedPlayer] = useState<number | null>(null);

  const playersWithBuffData = useMemo(() => {
    return players
      .filter((p) => p.classBuffs.length > 0)
      .sort((a, b) => {
        const aSum = summarize(a.classBuffs);
        const bSum = summarize(b.classBuffs);
        // Sort by issues first (missing+warning), then alphabetically
        const aIssues = aSum.missing * 2 + aSum.warning;
        const bIssues = bSum.missing * 2 + bSum.warning;
        if (aIssues !== bIssues) return bIssues - aIssues;
        return a.name.localeCompare(b.name);
      });
  }, [players]);

  if (playersWithBuffData.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        This log doesn&apos;t record which class buffs raiders had at the pull.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {playersWithBuffData.length} player{playersWithBuffData.length > 1 ? "s" : ""} with class buff data
      </p>
      {!recordsPrePullBuffs && (
        <p className="text-sm text-muted-foreground max-w-2xl">
          {label} logs leave out most raid buffs that were cast before the pull. When one isn&apos;t
          in the log we say so, rather than call it missing.
        </p>
      )}
      {playersWithBuffData.map((player) => {
        const { missing, warning, unknown } = summarize(player.classBuffs);
        const isExpanded = expandedPlayer === player.sourceId;

        return (
          <PlayerAccordionRow
            key={player.sourceId}
            name={player.name}
            className={player.className}
            spec={player.spec}
            isExpanded={isExpanded}
            onToggle={() => setExpandedPlayer(isExpanded ? null : player.sourceId)}
            badges={
              <>
                {missing > 0 && (
                  <span className="text-xs font-medium px-1.5 py-0.5 rounded badge-bad">
                    {missing} missing
                  </span>
                )}
                {warning > 0 && (
                  <span className="text-xs font-medium px-1.5 py-0.5 rounded badge-warn">
                    {warning} warning
                  </span>
                )}
                {unknown > 0 && (
                  <span className="text-xs font-medium px-1.5 py-0.5 rounded badge-neutral">
                    {unknown} not recorded
                  </span>
                )}
                {missing === 0 && warning === 0 && unknown === 0 && (
                  <span className="text-xs font-medium px-1.5 py-0.5 rounded badge-good">
                    All buffs
                  </span>
                )}
              </>
            }
          >
            <div className="divide-y divide-border">
              {player.classBuffs.map((buff, i) => (
                <div
                  key={`${buff.buffFamily}-${i}`}
                  className={`px-3 py-2 flex items-center gap-3 ${SEVERITY_STYLE[buff.severity].row}`}
                >
                  <span className={`text-sm font-bold shrink-0 ${SEVERITY_STYLE[buff.severity].text}`} aria-hidden>
                    {SEVERITY_STYLE[buff.severity].icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="text-sm">{buff.buffFamily}</span>
                    {buff.severity === "missing" && (
                      <span className="text-xs text-status-bad ml-2">Missing</span>
                    )}
                    {buff.severity === "unknown" && (
                      <span className="text-xs text-muted-foreground ml-2">Not recorded</span>
                    )}
                    {buff.severity === "warning" && buff.reason && (
                      <span className="text-xs text-status-warn ml-2">{buff.reason}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </PlayerAccordionRow>
        );
      })}
    </div>
  );
}
