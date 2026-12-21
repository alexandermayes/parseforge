"use client";

import { useMemo } from "react";
import { ART } from "@/lib/game-art";
import { flaskWords, type GameVersionId } from "@/lib/game-versions";
import { useWowheadTooltips } from "@/lib/use-wowhead";
import type { AnalysisResult, BuffAnalysis } from "@/lib/wcl-types";
import BentoPanel from "./BentoPanel";
import { ComparisonLegend } from "./ComparisonBar";
import ComparisonRow, { COMPARISON_LIST } from "./ComparisonRow";
import GameSlot from "./GameSlot";
import SpellLink, { buildRankedNames } from "./SpellLink";
import StatusMark from "./StatusMark";

export default function BuffUptimeComparison({
  data,
  consumables,
  gameVersion,
}: {
  data: BuffAnalysis;
  consumables: AnalysisResult["consumables"];
  gameVersion: GameVersionId;
}) {
  useWowheadTooltips([data]);
  const rankedNames = useMemo(() => buildRankedNames(data.buffs), [data.buffs]);

  const { missingBuffs, lowUptimeBuffs } = data;
  const flask = flaskWords(gameVersion);
  const prep = [
    { icon: ART.flask, label: `${flask[0].toUpperCase()}${flask.slice(1)}`, value: consumables.flask },
    { icon: ART.food, label: "Food", value: consumables.food },
    { icon: ART.weapon, label: "Weapon buff", value: consumables.weaponEnhancement },
  ].filter(({ value }) => value !== null);

  return (
    <BentoPanel as="h4" title="Buffs">
      <div className="space-y-6">
        <ul aria-label="Prep on this pull" className="flex flex-wrap gap-x-8 gap-y-3">
          {prep.map(({ icon, label, value }) => (
            <li key={label} className="flex items-center gap-2.5 font-medium">
              <GameSlot icon={icon} dim={!value} lit={!!value} />
              <span aria-hidden>{label}</span>
              <StatusMark value={value} label={label} className="size-5" />
            </li>
          ))}
        </ul>
        {data.buffs.length === 0 ? (
          <p className="text-sm text-muted-foreground">This log has no buffs to compare on this pull.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border pt-6">
              <ComparisonLegend them="Top players" />
              <p className="flex gap-4 text-sm font-medium">
                {missingBuffs.length > 0 && <span className="text-status-bad">{missingBuffs.length} missing</span>}
                {lowUptimeBuffs.length > 0 && <span className="text-status-warn">{lowUptimeBuffs.length} low</span>}
              </p>
            </div>
            <ul className={COMPARISON_LIST}>
              {data.buffs.map((b) => (
                <ComparisonRow
                  key={b.guid}
                  icon={b.icon}
                  dim={b.isMissing}
                  name={
                    <>
                      <SpellLink
                        name={rankedNames.get(b.guid) ?? b.name}
                        guid={b.guid}
                        gameVersion={gameVersion}
                        icon={false}
                      />
                      {b.isMissing && <span className="text-status-bad"> Missing</span>}
                    </>
                  }
                  you={b.playerUptime}
                  them={b.topUptime}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </BentoPanel>
  );
}
