"use client";

import { useMemo, useState } from "react";
import { Check, CircleHelp, TriangleAlert, X, type LucideIcon } from "lucide-react";
import type { CLAPlayerResult, CLAClassBuff } from "@/lib/cla-types";
import { getGameVersion, type GameVersionId } from "@/lib/game-versions";
import PlayerAccordionRow, { AccordionList } from "./PlayerAccordionRow";

type Severity = CLAClassBuff["severity"];

const SEVERITY: Record<Severity, { icon: LucideIcon; text: string; label: string }> = {
  missing: { icon: X, text: "text-status-bad", label: "Missing" },
  warning: { icon: TriangleAlert, text: "text-status-warn", label: "Check this one" },
  unknown: { icon: CircleHelp, text: "text-muted-foreground", label: "Not in the log" },
  ok: { icon: Check, text: "text-muted-foreground", label: "Had it" },
};
const ORDER: Severity[] = ["missing", "warning", "unknown", "ok"];

const ofSeverity = (buffs: CLAClassBuff[], severity: Severity) => buffs.filter((b) => b.severity === severity);

function Summary({ buffs }: { buffs: CLAClassBuff[] }) {
  const missing = ofSeverity(buffs, "missing");
  const warning = ofSeverity(buffs, "warning");
  const unknown = ofSeverity(buffs, "unknown");
  if (missing.length + warning.length + unknown.length === 0) {
    return <span className="text-muted-foreground">Had every buff</span>;
  }
  const names = (list: CLAClassBuff[]) => list.map((b) => b.buffFamily).join(", ");
  return (
    <>
      {missing.length > 0 && <span className="block text-status-bad">Missing {names(missing)}</span>}
      {warning.length > 0 && <span className="block text-status-warn">Check {names(warning)}</span>}
      {unknown.length > 0 && (
        <span className="block text-muted-foreground">
          {unknown.length} {unknown.length === 1 ? "buff" : "buffs"} not in the log
        </span>
      )}
    </>
  );
}

export default function CLAClassBuffs({
  players,
  gameVersion,
}: {
  players: CLAPlayerResult[];
  gameVersion: GameVersionId;
}) {
  const { recordsPrePullBuffs, label } = getGameVersion(gameVersion);
  const [expandedPlayer, setExpandedPlayer] = useState<number | null>(null);

  const withBuffs = useMemo(() => {
    const issues = ({ classBuffs }: CLAPlayerResult) =>
      ofSeverity(classBuffs, "missing").length * 2 + ofSeverity(classBuffs, "warning").length;
    return players
      .filter((p) => p.classBuffs.length > 0)
      .sort((a, b) => issues(b) - issues(a) || a.name.localeCompare(b.name));
  }, [players]);

  if (withBuffs.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        This log doesn&apos;t record which class buffs raiders had at the pull.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="max-w-prose text-sm text-muted-foreground">
        The class buffs each raider had, with the most missing first.
        {!recordsPrePullBuffs &&
          ` ${label} logs leave out most raid buffs cast before the pull, so a buff that isn't in the log isn't counted as missing.`}
      </p>
      <AccordionList>
        {withBuffs.map((player) => {
          const expanded = expandedPlayer === player.sourceId;
          const buffs = ORDER.flatMap((severity) => ofSeverity(player.classBuffs, severity));
          return (
            <PlayerAccordionRow
              key={player.sourceId}
              name={player.name}
              className={player.className}
              spec={player.spec}
              isExpanded={expanded}
              onToggle={() => setExpandedPlayer(expanded ? null : player.sourceId)}
              summary={<Summary buffs={player.classBuffs} />}
            >
              <ul className="divide-y divide-border text-sm">
                {buffs.map((buff, i) => {
                  const { icon: Icon, text, label: status } = SEVERITY[buff.severity];
                  return (
                    <li key={`${buff.buffFamily}-${i}`} className="flex items-start gap-2 py-2">
                      <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${text}`} />
                      <span>
                        {buff.buffFamily}{" "}
                        <span className={text}>{(buff.severity === "warning" && buff.reason) || status}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </PlayerAccordionRow>
          );
        })}
      </AccordionList>
    </div>
  );
}
