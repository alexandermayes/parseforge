"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { activityColor, classColor, overhealColor } from "@/lib/constants";
import { buffIcon, classIcon } from "@/lib/game-art";
import type { GameVersionId } from "@/lib/game-versions";
import { formatCompact } from "@/lib/format-compact";
import { prepGaps, raidersToTalkTo } from "@/lib/raid-talk";
import { formatFightTime, spacedName } from "@/lib/utils";
import type { DeathDetail, HealerMetrics, RaidBuffCoverage, RaidPlayerMetrics } from "@/lib/wcl-types";
import BentoPanel from "./BentoPanel";
import ComparisonBar from "./ComparisonBar";
import GameSlot from "./GameSlot";
import Hint from "./Hint";

const TALK_TITLE = ["", "Talk to this raider", "Talk to these two", "Talk to these three"];

/** Who came least prepared, and what each of them was missing. Not shown when nobody stands out. */
export function TalkToThese({
  players,
  gameVersion,
  onPlayerClick,
}: {
  players: RaidPlayerMetrics[];
  gameVersion: GameVersionId;
  onPlayerClick: (sourceId: number) => void;
}) {
  const raiders = raidersToTalkTo(players);
  if (raiders.length === 0) return null;

  return (
    <BentoPanel
      as="h3"
      title={TALK_TITLE[raiders.length]}
      hint={
        <Hint label="How these are picked">
          They came to this pull missing the most: flask, food, weapon buff and enchants.
        </Hint>
      }
    >
      <ul className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-3">
        {raiders.map((p) => (
          <li
            key={p.sourceId}
            className="flex flex-col items-start gap-4 max-md:border-t max-md:border-border max-md:pt-6 max-md:first:border-0 max-md:first:pt-0"
          >
            <div className="flex max-w-full min-w-0 items-center gap-3">
              <GameSlot icon={classIcon(p.className)} className="[--slot:3.25rem]" />
              <div className="min-w-0">
                <p className="truncate text-xl font-semibold" style={{ color: classColor(p.className) }}>
                  {p.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  {spacedName(p.spec)} {spacedName(p.className)}
                </p>
              </div>
            </div>
            <ul className="flex-1 space-y-2">
              {prepGaps(p, gameVersion).map(({ icon, label }) => (
                <li key={label} className="flex items-center gap-2.5">
                  <GameSlot size="sm" icon={icon} />
                  {label}
                </li>
              ))}
            </ul>
            <Button variant="outline" onClick={() => onPlayerClick(p.sourceId)}>
              See their fixes<span className="sr-only">: {p.name}</span>
            </Button>
          </li>
        ))}
      </ul>
    </BentoPanel>
  );
}

const DEATHS_SHOWN = 5;

export function DeathLog({ deaths, fightDuration }: { deaths: DeathDetail[]; fightDuration: number }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? deaths : deaths.slice(0, DEATHS_SHOWN);

  return (
    <BentoPanel
      id="deaths"
      as="h3"
      title={deaths.length === 1 ? "1 death" : `${deaths.length} deaths`}
      action={
        deaths.length > DEATHS_SHOWN && (
          <Button variant="outline" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
            {expanded ? "Show fewer" : `Show all ${deaths.length}`}
          </Button>
        )
      }
    >
      <div className="space-y-4">
        {/* The pull from end to end, with a mark where each raider fell. */}
        <div aria-hidden className="relative h-2.5 overflow-hidden rounded-full bg-surface-3">
          {deaths.map((d, i) => (
            <div
              key={`${d.sourceId}-${i}`}
              className="absolute top-0 h-full w-1 rounded-full bg-status-bad"
              style={{
                left: `${fightDuration > 0 ? Math.min(99, Math.max(0, (d.fightTimeMs / fightDuration) * 100)) : 0}%`,
              }}
            />
          ))}
        </div>

        <ol className="divide-y divide-border">
          {shown.map((d, i) => (
            <li key={`${d.sourceId}-${i}`} className="flex items-center gap-3 py-2">
              <GameSlot size="sm" icon={classIcon(d.playerClass)} />
              <span className="min-w-0 flex-1 truncate font-medium" style={{ color: classColor(d.playerClass) }}>
                {d.playerName}
              </span>
              <span className="text-muted-foreground tabular-nums">{formatFightTime(d.fightTimeMs)}</span>
            </li>
          ))}
        </ol>
      </div>
    </BentoPanel>
  );
}

export function HealerPanel({ healers }: { healers: HealerMetrics[] }) {
  const topHps = Math.max(...healers.map((h) => h.hps), 1);

  return (
    <BentoPanel id="healers" as="h3" title="Healers">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th scope="col" className="pb-2 text-left font-medium">
              Healer
            </th>
            <th scope="col" className="pb-2 pl-3 text-right font-medium">
              HPS
            </th>
            <th scope="col" className="pb-2 pl-3 text-right font-medium">
              Overheal
            </th>
            <th scope="col" className="pb-2 pl-3 text-right font-medium">
              Active
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border tabular-nums">
          {healers.map((h) => (
            <tr key={h.sourceId}>
              <th scope="row" className="w-1/2 max-w-0 py-2 text-left font-normal">
                <span className="flex items-center gap-2.5">
                  <GameSlot size="sm" icon={classIcon(h.className)} />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="block truncate font-medium" style={{ color: classColor(h.className) }}>
                      {h.name}
                    </span>
                    <ComparisonBar kind="you" percent={(h.hps / topHps) * 100} className="h-1.5" />
                  </span>
                </span>
              </th>
              <td className="py-2 pl-3 text-right font-medium">{formatCompact(h.hps)}</td>
              <td
                className={`py-2 pl-3 text-right ${h.totalHealing === 0 ? "text-muted-foreground" : overhealColor(h.overhealPercent)}`}
              >
                {h.totalHealing === 0 ? "No healing" : `${h.overhealPercent.toFixed(0)}%`}
              </td>
              <td className={`py-2 pl-3 text-right ${activityColor(h.activityPercent)}`}>
                {h.activityPercent.toFixed(0)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </BentoPanel>
  );
}

export function RaidBuffs({ buffs }: { buffs: RaidBuffCoverage[] }) {
  const missing = buffs.filter((b) => !b.available);
  const covered = buffs.filter((b) => b.available);

  return (
    <BentoPanel
      id="raid-buffs"
      as="h3"
      title="Who can bring each raid buff"
      className="lg:col-span-2"
      hint={
        <Hint label="About raid buffs">
          Based on the classes in the raid. The buff &amp; gear audit shows who actually had them.
        </Hint>
      }
    >
      <ul className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
        {[...missing, ...covered].map((buff) => (
          <li key={buff.buffName} className="flex items-start gap-3">
            <GameSlot icon={buffIcon(buff.buffName)} lit={buff.available} dim={!buff.available} />
            <div className="min-w-0 text-sm">
              <p className="font-medium">{buff.buffName}</p>
              {buff.available ? (
                <p className="break-words text-muted-foreground">{buff.providers.join(", ")}</p>
              ) : (
                <p className="text-status-bad">No {spacedName(buff.providedBy)} in the raid</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </BentoPanel>
  );
}
