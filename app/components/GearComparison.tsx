"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { GearAnalysis, GearPopularityAnalysis } from "@/lib/wcl-types";
import { useWowheadTooltips } from "@/lib/use-wowhead";
import type { GameVersionId } from "@/lib/game-versions";
import ComparisonBar from "./ComparisonBar";
import ItemLink, { GemLinks } from "./ItemLink";

function GearPopularity({ data, gameVersion }: { data: GearPopularityAnalysis; gameVersion: GameVersionId }) {
  if (data.sampleSize === 0 || data.slots.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>What top players wear</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Across {data.sampleSize} top players. You match{" "}
          <span className="font-medium text-foreground tabular-nums">
            {data.popularMatchCount} of {data.totalSlots}
          </span>{" "}
          slots.
        </p>
        <ul className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
          {data.slots.map((slot) => (
            <li key={slot.slot} className="min-w-0 space-y-1.5">
              <h5 className="text-sm font-medium">{slot.slotName}</h5>
              <ul className="space-y-1">
                {slot.items.slice(0, 3).map((item) => (
                  <li key={item.id} className="grid grid-cols-[2.5rem_2.5rem_minmax(0,1fr)] items-center gap-2 text-sm">
                    <ComparisonBar kind="them" percent={item.percentage} className="h-1.5" />
                    <span className="text-right text-muted-foreground tabular-nums">{item.percentage}%</span>
                    <span className="min-w-0">
                      <ItemLink id={item.id} name={item.name} gameVersion={gameVersion} />
                      {slot.playerItemId === item.id && <span className="font-medium text-status-good"> Yours</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export default function GearComparison({
  data,
  popularity,
  gameVersion,
}: {
  data: GearAnalysis;
  popularity?: GearPopularityAnalysis;
  gameVersion: GameVersionId;
}) {
  useWowheadTooltips([data, popularity]);
  const slots = data.slots.filter((s) => s.playerItem || s.topItem);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Your gear</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {slots.length === 0 ? (
            <p className="text-sm text-muted-foreground">This log doesn&apos;t record gear for this raider.</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {data.playerAvgIlvl > 0 && (
                  <>
                    Average ilvl{" "}
                    <span className="font-medium text-foreground tabular-nums">{data.playerAvgIlvl}</span>.{" "}
                  </>
                )}
                {data.missingEnchants > 0 ? (
                  <span className="font-medium text-status-bad">
                    {data.missingEnchants} missing {data.missingEnchants === 1 ? "enchant" : "enchants"}.
                  </span>
                ) : (
                  "No missing enchants."
                )}
              </p>
              <div
                aria-hidden
                className="grid grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-3 text-xs font-medium text-muted-foreground max-sm:hidden"
              >
                <span className="col-start-2">You</span>
                <span>Top player</span>
              </div>
              <ul className="divide-y divide-border border-t border-border text-sm">
                {slots.map((slot) => {
                  const { playerItem, topItem } = slot;
                  return (
                    <li
                      key={slot.slot}
                      className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 py-2.5 sm:grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,1fr)]"
                    >
                      <span className="text-muted-foreground">{slot.slotName}</span>
                      <div className="min-w-0 space-y-0.5">
                        {playerItem ? (
                          <ItemLink
                            id={playerItem.id}
                            name={playerItem.name}
                            gameVersion={gameVersion}
                            className="font-medium"
                          />
                        ) : (
                          <span className="text-muted-foreground">Nothing equipped</span>
                        )}
                        <p className="flex flex-wrap gap-x-3 text-muted-foreground">
                          {!!playerItem?.itemLevel && (
                            <span className="tabular-nums">ilvl {playerItem.itemLevel}</span>
                          )}
                          {/* permanentEnchant is an enchantment id, not a spell
                              id, so Wowhead would rename a link to it after an
                              unrelated spell. Plain text instead. */}
                          {slot.playerEnchant && <span>{slot.playerEnchant}</span>}
                          {!!playerItem?.gems?.length && (
                            <GemLinks gems={playerItem.gems} gameVersion={gameVersion} />
                          )}
                          {slot.missingEnchant && <span className="font-medium text-status-bad">No enchant</span>}
                        </p>
                      </div>
                      <p className="col-start-2 min-w-0 text-muted-foreground sm:col-start-3">
                        {(slot.isSame || topItem) && <span className="sm:sr-only">Top player: </span>}
                        {slot.isSame
                          ? "Same"
                          : topItem && <ItemLink id={topItem.id} name={topItem.name} gameVersion={gameVersion} />}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {popularity && <GearPopularity data={popularity} gameVersion={gameVersion} />}
    </div>
  );
}
