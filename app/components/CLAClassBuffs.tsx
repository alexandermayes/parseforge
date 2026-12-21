"use client";

import { useMemo, useState } from "react";
import type { CLAPlayerResult, CLAClassBuff } from "@/lib/cla-types";
import { buffIcon } from "@/lib/game-art";
import { getGameVersion, type GameVersionId } from "@/lib/game-versions";
import BentoPanel from "./BentoPanel";
import ComparisonBar from "./ComparisonBar";
import GameSlot from "./GameSlot";
import Hint from "./Hint";
import PlayerAccordionRow, { AccordionList } from "./PlayerAccordionRow";

type Severity = CLAClassBuff["severity"];

const SEVERITY: Record<Severity, { text: string; label: string }> = {
  missing: { text: "text-status-bad", label: "Missing" },
  warning: { text: "text-status-warn", label: "Check this one" },
  unknown: { text: "text-muted-foreground", label: "Not recorded" },
  ok: { text: "text-muted-foreground", label: "Had it" },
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
      {missing.length > 0 && (
        <span className="block">
          <span className="font-medium text-status-bad">Missing</span> {names(missing)}
        </span>
      )}
      {warning.length > 0 && (
        <span className="block">
          <span className="font-medium text-status-warn">Check</span> {names(warning)}
        </span>
      )}
      {unknown.length > 0 && (
        <span className="block text-muted-foreground">
          {unknown.length} {unknown.length === 1 ? "buff" : "buffs"} not recorded
        </span>
      )}
    </>
  );
}

/** Buffs the raid was short of, which one caster fixes, not each raider. */
function missingAcrossRaid(players: CLAPlayerResult[]): { name: string; missing: number; of: number }[] {
  const counts = new Map<string, { missing: number; of: number }>();
  for (const { buffFamily, severity } of players.flatMap((p) => p.classBuffs)) {
    if (severity === "unknown") continue;
    const count = counts.get(buffFamily) ?? { missing: 0, of: 0 };
    counts.set(buffFamily, { missing: count.missing + (severity === "missing" ? 1 : 0), of: count.of + 1 });
  }
  return [...counts]
    .map(([name, count]) => ({ name, ...count }))
    .filter(({ missing }) => missing > 1)
    .sort((a, b) => b.missing - a.missing || a.name.localeCompare(b.name));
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

  const raidWide = useMemo(() => missingAcrossRaid(withBuffs), [withBuffs]);

  if (withBuffs.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        This log doesn&apos;t record which class buffs raiders had at the pull.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {!recordsPrePullBuffs && (
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          {label} logs leave out most buffs cast before the pull.
          <Hint label="About missing buffs">A buff that isn&apos;t in the log isn&apos;t counted as missing.</Hint>
        </p>
      )}
      {raidWide.length > 0 && (
        <BentoPanel as="h3" title="Missing across the raid">
          <ul className="grid grid-cols-1 gap-x-12 gap-y-4 sm:grid-cols-2">
            {raidWide.map(({ name, missing, of }) => (
              <li key={name} className="flex items-center gap-3">
                <GameSlot icon={buffIcon(name)} />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="flex justify-between gap-3">
                    <span className="min-w-0 font-medium">{name}</span>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                      {missing} of {of}
                    </span>
                  </p>
                  <ComparisonBar kind="missing" percent={(missing / of) * 100} className="h-1.5" />
                </div>
              </li>
            ))}
          </ul>
        </BentoPanel>
      )}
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
              <ul className="grid grid-cols-1 gap-x-8 gap-y-3 py-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {buffs.map((buff, i) => {
                  const { text, label: status } = SEVERITY[buff.severity];
                  return (
                    <li key={`${buff.buffFamily}-${i}`} className="flex items-center gap-3">
                      <GameSlot
                        icon={buffIcon(buff.buffFamily)}
                        lit={buff.severity === "ok"}
                        dim={buff.severity === "missing" || buff.severity === "unknown"}
                      />
                      <span className="min-w-0">
                        <span className="block font-medium">{buff.buffFamily}</span>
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
