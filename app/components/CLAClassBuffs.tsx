"use client";

import { useMemo, useState } from "react";
import { Check, CircleHelp, TriangleAlert, X, type LucideIcon } from "lucide-react";
import type { CLAPlayerResult, CLAClassBuff } from "@/lib/cla-types";
import { getGameVersion, type GameVersionId } from "@/lib/game-versions";
import Hint from "./Hint";
import PlayerAccordionRow, { AccordionList } from "./PlayerAccordionRow";

type Severity = CLAClassBuff["severity"];

const SEVERITY: Record<Severity, { icon: LucideIcon; text: string; label: string }> = {
  missing: { icon: X, text: "text-status-bad", label: "Missing" },
  warning: { icon: TriangleAlert, text: "text-status-warn", label: "Check this one" },
  unknown: { icon: CircleHelp, text: "text-muted-foreground", label: "Not recorded" },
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
      {missing.length > 0 &&
        <span className="block">
          <span className="font-medium text-status-bad">Missing</span> {names(missing)}
        </span>
      }
      {warning.length > 0 &&
        <span className="block">
          <span className="font-medium text-status-warn">Check</span> {names(warning)}
        </span>
      }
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
    <div className="space-y-3">
      {!recordsPrePullBuffs && (
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          {label} logs leave out most buffs cast before the pull.
          <Hint label="About missing buffs">A buff that isn&apos;t in the log isn&apos;t counted as missing.</Hint>
        </p>
      )}
      {raidWide.length > 0 && (
        <section aria-labelledby="raid-wide-heading" className="surface-card space-y-2 p-4 sm:p-5">
          <h3 id="raid-wide-heading" className="text-heading">
            Missing on more than one raider
          </h3>
          <ul className="divide-y divide-border text-sm">
            {raidWide.map(({ name, missing, of }) => (
              <li key={name} className="flex justify-between gap-3 py-2 last:pb-0">
                <span className="font-medium">{name}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {missing} of {of} raiders
                </span>
              </li>
            ))}
          </ul>
        </section>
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
