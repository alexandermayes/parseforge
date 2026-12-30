"use client";

import { useMemo } from "react";
import type { GameVersionId } from "@/lib/game-versions";
import { useWowheadTooltips } from "@/lib/use-wowhead";
import type { AbilityShare } from "@/lib/wcl-types";
import BentoPanel from "./BentoPanel";
import { ComparisonLegend } from "./ComparisonBar";
import ComparisonRow, { COMPARISON_LIST } from "./ComparisonRow";
import SpellLink, { buildRankedNames } from "./SpellLink";

export default function AbilityBreakdown({ data, gameVersion }: { data: AbilityShare[]; gameVersion: GameVersionId }) {
  useWowheadTooltips([data]);
  const rankedNames = useMemo(() => buildRankedNames(data), [data]);

  return (
    <BentoPanel as="h4" title="Share by ability">
      {data.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          This log has no damage or healing from this raider on this pull.
        </p>
      ) : (
        <div className="space-y-6">
          <ComparisonLegend them="Top players" />
          <ul className={COMPARISON_LIST}>
            {data.map((a) => (
              <ComparisonRow
                key={a.guid}
                icon={a.icon}
                dim={a.playerShare === 0}
                name={
                  <>
                    <SpellLink
                      name={rankedNames.get(a.guid) ?? a.name}
                      guid={a.guid}
                      gameVersion={gameVersion}
                      icon={false}
                    />
                    {a.playerShare === 0 && <span className="font-normal text-muted-foreground"> (not used)</span>}
                  </>
                }
                you={a.playerShare}
                them={a.topShare}
              />
            ))}
          </ul>
        </div>
      )}
    </BentoPanel>
  );
}
