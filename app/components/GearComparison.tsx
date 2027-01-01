"use client";

import { ART, emptySlotIcon, iconName, itemQuality } from "@/lib/game-art";
import type { GameVersionId } from "@/lib/game-versions";
import { useWowheadTooltips } from "@/lib/use-wowhead";
import type {
  GearAnalysis,
  GearPopularityAnalysis,
  GearSlotComparison,
  TopEnchant,
  TopEnchantsAnalysis,
} from "@/lib/wcl-types";
import BentoPanel from "./BentoPanel";
import GameSlot from "./GameSlot";
import ItemLink, { GemLinks } from "./ItemLink";

// Below this, a top player's item or enchant is their own odd choice.
const MIN_PERCENT = 5;
const MAX_PICKS = 3;
const MAX_ENCHANTS = 2;
// A share of fewer players than this says more than it knows, so give the count.
const MIN_FOR_PERCENT = 10;

interface Pick {
  id: number;
  name?: string;
  icon?: string;
  quality?: number | string;
  /** Share of the top players wearing it; null when only one was looked at. */
  percent: number | null;
}

function topPicks({ slot, topItem }: GearSlotComparison, popularity?: GearPopularityAnalysis): Pick[] {
  const worn = popularity?.slots.find((s) => s.slot === slot)?.items ?? [];
  if (worn.length > 0) {
    return worn
      .filter((item, i) => i === 0 || item.percentage >= MIN_PERCENT)
      .slice(0, MAX_PICKS)
      .map((item) => ({ ...item, percent: item.percentage }));
  }
  return topItem ? [{ ...topItem, percent: null }] : [];
}

function topEnchants(slot: number, { slots, sampleSize }: TopEnchantsAnalysis): (TopEnchant & { share: string })[] {
  const enchants = slots.find((s) => s.slot === slot)?.enchants ?? [];
  return enchants
    .map((enchant) => ({ ...enchant, percent: Math.round((enchant.count / sampleSize) * 100) }))
    .filter(({ percent }, i) => i === 0 || percent >= MIN_PERCENT)
    .slice(0, MAX_ENCHANTS)
    .map(({ percent, ...enchant }) => ({
      ...enchant,
      share: sampleSize < MIN_FOR_PERCENT ? `${enchant.count} of top ${sampleSize}` : `${percent}%`,
    }));
}

/** What the raider wore, slot by slot, beside what the top players wear there and enchant it with. */
export default function GearComparison({
  data,
  popularity,
  enchants,
  gameVersion,
}: {
  data: GearAnalysis;
  popularity?: GearPopularityAnalysis;
  enchants: TopEnchantsAnalysis;
  gameVersion: GameVersionId;
}) {
  useWowheadTooltips([data, popularity]);
  const slots = data.slots.filter((s) => s.playerItem || s.topItem);
  const sampled = !!popularity && popularity.sampleSize > 0;

  return (
    <BentoPanel as="h4" title="Gear">
      {slots.length === 0 ? (
        <p className="text-sm text-muted-foreground">This log doesn&apos;t record gear for this raider.</p>
      ) : (
        <div>
          <p className="text-muted-foreground">
            {data.playerAvgIlvl > 0 && (
              <>
                Average ilvl <span className="font-medium text-foreground tabular-nums">{data.playerAvgIlvl}</span>
                .{" "}
              </>
            )}
            {data.missingEnchants > 0 ? (
              <span className="font-medium text-status-bad">
                {data.missingEnchants} missing {data.missingEnchants === 1 ? "enchant" : "enchants"}.
              </span>
            ) : (
              "No missing enchants."
            )}
            {sampled && (
              <>
                {" "}
                You wear the popular pick in{" "}
                <span className="font-medium text-foreground tabular-nums">
                  {popularity.popularMatchCount} of {popularity.totalSlots}
                </span>{" "}
                slots.
              </>
            )}
          </p>
          <div
            aria-hidden
            className="mt-5 grid grid-cols-2 gap-x-10 border-b border-border pb-2 text-sm font-medium text-muted-foreground max-md:hidden"
          >
            <span>You</span>
            <span>{sampled ? `Top ${popularity.sampleSize} players` : "Top player"}</span>
          </div>
          <ul className="divide-y divide-border max-md:mt-3">
            {slots.map((slot) => {
              const { playerItem } = slot;
              const picks = topPicks(slot, popularity);
              const slotEnchants = topEnchants(slot.slot, enchants);
              return (
                <li key={slot.slot} className="grid grid-cols-1 gap-x-10 gap-y-3 py-4 last:pb-0 md:grid-cols-2">
                  <div className="flex min-w-0 items-start gap-3">
                    <GameSlot
                      icon={playerItem ? iconName(playerItem.icon) : emptySlotIcon(slot.slot)}
                      quality={itemQuality(playerItem?.quality)}
                      dim={!playerItem}
                    />
                    <div className="min-w-0 text-sm">
                      <p className="text-muted-foreground">{slot.slotName}</p>
                      {playerItem ? (
                        <ItemLink
                          id={playerItem.id}
                          name={playerItem.name}
                          gameVersion={gameVersion}
                          icon={false}
                          className="text-base font-medium"
                        />
                      ) : (
                        <p className="text-base text-muted-foreground">Nothing equipped</p>
                      )}
                      <p className="flex flex-wrap gap-x-3 text-muted-foreground">
                        {!!playerItem?.itemLevel && <span className="tabular-nums">ilvl {playerItem.itemLevel}</span>}
                        {/* permanentEnchant is an enchantment id, not a spell
                            id, so Wowhead would rename a link to it after an
                            unrelated spell. Plain text instead. */}
                        {slot.playerEnchant && <span>{slot.playerEnchant}</span>}
                        {slot.missingEnchant && <span className="font-medium text-status-bad">No enchant</span>}
                        {!!playerItem?.gems?.length && <GemLinks gems={playerItem.gems} gameVersion={gameVersion} />}
                      </p>
                    </div>
                  </div>
                  {(picks.length > 0 || slotEnchants.length > 0) && (
                    <div className="space-y-3 self-center text-sm max-md:pl-14">
                      {picks.length > 0 && (
                        <ul aria-label={`${slot.slotName}, top players`} className="space-y-2">
                          {picks.map(({ id, name, icon, quality, percent }) => (
                            <li key={id} className="flex min-w-0 items-center gap-2.5">
                              <GameSlot size="sm" icon={iconName(icon)} quality={itemQuality(quality)} />
                              <span className="min-w-0">
                                <ItemLink id={id} name={name} gameVersion={gameVersion} icon={false} />
                                {playerItem?.id === id && <span className="font-medium text-status-good"> Yours</span>}
                              </span>
                              {percent !== null && (
                                <span className="ml-auto shrink-0 text-muted-foreground tabular-nums">{percent}%</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                      {slotEnchants.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-muted-foreground">Top enchants</p>
                          <ul aria-label={`${slot.slotName}, top enchants`} className="space-y-2">
                            {slotEnchants.map(({ name, isPlayers, share }) => (
                              <li key={name} className="flex min-w-0 items-center gap-2.5">
                                <GameSlot size="sm" icon={ART.enchants} />
                                <span className="min-w-0">
                                  {name}
                                  {isPlayers && <span className="font-medium text-status-good"> Yours</span>}
                                </span>
                                <span className="ml-auto shrink-0 text-muted-foreground tabular-nums">{share}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </BentoPanel>
  );
}
