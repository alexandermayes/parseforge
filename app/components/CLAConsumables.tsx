"use client";

import { useMemo, useState } from "react";
import type { CLAPlayerResult, CLAUsedConsumable } from "@/lib/cla-types";
import { consumableState, type ConsumableState, type NeedState } from "@/lib/consumable-state";
import { needIcon } from "@/lib/game-art";
import { flaskWords, getGameVersion, type GameVersionId } from "@/lib/game-versions";
import { useWowheadTooltips } from "@/lib/use-wowhead";
import BentoPanel from "./BentoPanel";
import ComparisonBar from "./ComparisonBar";
import GameSlot from "./GameSlot";
import Hint from "./Hint";
import PlayerAccordionRow, { AccordionList } from "./PlayerAccordionRow";
import SpellLink from "./SpellLink";

interface Row {
  player: CLAPlayerResult;
  state: ConsumableState;
}

const MAX_RAID_ITEMS = 6;

/** Elixirs will do instead of a flask, so that is what someone without either is missing. */
function gapLabel({ key, label }: NeedState, gameVersion: GameVersionId): string {
  if (key !== "flask") return label;
  const words = flaskWords(gameVersion);
  return words[0].toUpperCase() + words.slice(1);
}

const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1);
/** What a raider left out that they could do without. A flask costs too much to expect one. */
const unused = ({ needs }: ConsumableState) =>
  needs.filter((n) => n.covered === 0 && n.gaps === 0 && n.key !== "flask");
const gapsIn = ({ needs }: ConsumableState) => needs.filter((n) => n.gaps > 0);
const wastedIn = ({ needs, also }: ConsumableState) => [
  ...new Map(
    [...needs.flatMap((n) => n.used), ...also].filter((item) => item.outdoneBy).map((item) => [item.name, item]),
  ).values(),
];

/** "6 of 9 kills", or nothing when it was all of them. */
function pullsText(count: number, pulls: number): string {
  return count < pulls ? `${count} of ${pulls} kills` : "";
}

/** "Nothing for crit, mana regen", or "No elixirs" in a game where that is all we can tell. */
function unusedText(needs: NeedState[]): string {
  const kinds = needs.filter((n) => n.key === "elixirs").map((n) => `No ${lowerFirst(n.label)}`);
  const effects = needs.filter((n) => n.key !== "elixirs").map((n) => lowerFirst(n.label));
  return [...kinds, ...(effects.length > 0 ? [`Nothing for ${effects.join(", ")}`] : [])].join(". ");
}

/** What went missing on a raider's pulls, and what they left out. */
function Summary({ state, gameVersion }: { state: ConsumableState; gameVersion: GameVersionId }) {
  const gaps = gapsIn(state);
  const skipped = unused(state);
  const wasted = wastedIn(state);
  const nameGap = (need: NeedState) => {
    const some = need.gaps < state.pulls ? ` (${need.gaps} of ${state.pulls} kills)` : "";
    // A flask is both elixirs, which the hint says once instead of every row twice.
    return lowerFirst(gapLabel(need, gameVersion)).replace(/ elixir or flask$/, " elixir") + some;
  };
  return (
    <span className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-6">
      <span className="flex shrink-0 flex-wrap gap-1.5 lg:w-59">
        {state.needs.map((need) => (
          <GameSlot
            key={need.key}
            size="sm"
            icon={need.used[0]?.icon ?? needIcon(need.key)}
            lit={need.covered === state.pulls}
            dim={need.covered === 0}
          />
        ))}
      </span>
      <span className="min-w-0">
        {gaps.length > 0 && (
          <span className="block">
            <span className="font-medium text-status-bad">Missing</span> {gaps.map(nameGap).join(", ")}
          </span>
        )}
        {skipped.length > 0 && <span className="block text-muted-foreground">{unusedText(skipped)}</span>}
        {wasted.length > 0 && (
          <span className="block">
            <span className="font-medium text-status-warn">Added nothing</span> {wasted.map((w) => w.name).join(", ")}
          </span>
        )}
        {gaps.length + skipped.length + wasted.length === 0 && (
          <span className="text-muted-foreground">
            {state.needs.some((n) => n.covered === 0) ? "Everything but a flask" : "Everything on the list"}
          </span>
        )}
      </span>
    </span>
  );
}

function UsedItem({ item, pulls, gameVersion }: { item: CLAUsedConsumable; pulls: number; gameVersion: GameVersionId }) {
  const notes = [item.gives, pullsText(item.fightIds.length, pulls)].filter(Boolean).join(" · ");
  return (
    <span className="block">
      {item.spellId > 0 ? (
        <SpellLink name={item.name} guid={item.spellId} gameVersion={gameVersion} icon={false} />
      ) : (
        item.name
      )}
      {notes && <span className="block text-muted-foreground tabular-nums">{notes}</span>}
      {item.outdoneBy && (
        <span className="block font-medium text-status-warn">Adds nothing next to {item.outdoneBy}</span>
      )}
    </span>
  );
}

function RaiderDetail({ state, gameVersion }: { state: ConsumableState; gameVersion: GameVersionId }) {
  return (
    <div className="divide-y divide-border text-sm">
      <ul className="grid grid-cols-1 gap-x-8 gap-y-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
        {state.needs.map((need) => (
          <li key={need.key} className="flex items-start gap-3">
            <GameSlot
              icon={need.used[0]?.icon ?? needIcon(need.key)}
              lit={need.covered === state.pulls}
              dim={need.covered === 0}
            />
            <div className="min-w-0 space-y-1">
              <p className="font-medium">{need.label}</p>
              {need.used.map((item) => (
                <UsedItem
                  key={`${item.spellId}-${item.name}`}
                  item={item}
                  pulls={state.pulls}
                  gameVersion={gameVersion}
                />
              ))}
              {need.gaps > 0 ? (
                <p className="font-medium text-status-bad">
                  Missing{need.gaps < state.pulls && ` on ${need.gaps} of ${state.pulls} kills`}
                </p>
              ) : (
                need.covered === 0 && <p className="text-muted-foreground">Not used</p>
              )}
              {need.covered === 0 && need.example && (
                <p className="text-muted-foreground">Others here used {need.example}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {state.also.length > 0 && (
        <div className="space-y-3 py-4">
          <p className="font-medium">Also used</p>
          <ul className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {state.also.map((item) => (
              <li key={`${item.spellId}-${item.name}`} className="flex items-start gap-3">
                <GameSlot size="sm" icon={item.icon} />
                <UsedItem item={item} pulls={state.pulls} gameVersion={gameVersion} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** The food, flask and weapon buff the raid went without, most raiders first. */
function raidGaps(rows: Row[], gameVersion: GameVersionId) {
  const gaps = new Map<string, { icon: string; label: string; missing: number }>();
  for (const need of rows.flatMap(({ state }) => gapsIn(state))) {
    const gap = gaps.get(need.key) ?? { icon: needIcon(need.key), label: gapLabel(need, gameVersion), missing: 0 };
    gaps.set(need.key, { ...gap, missing: gap.missing + 1 });
  }
  return [...gaps.values()].sort((a, b) => b.missing - a.missing || a.label.localeCompare(b.label));
}

/** Every consumable in the raid with how many raiders used it, most first. */
function raidItems(rows: Row[]) {
  const items = new Map<string, { item: CLAUsedConsumable; raiders: number }>();
  for (const { state } of rows) {
    const used = new Map([...state.needs.flatMap((n) => n.used), ...state.also].map((i) => [`${i.spellId}-${i.name}`, i]));
    for (const [key, item] of used) items.set(key, { item, raiders: (items.get(key)?.raiders ?? 0) + 1 });
  }
  return [...items].sort(([, a], [, b]) => b.raiders - a.raiders || a.item.name.localeCompare(b.item.name));
}

/** Which consumables each raider used, sorted by what they do for the raider's spec. */
export default function CLAConsumables({
  players,
  selectedFightId,
  gameVersion,
}: {
  players: CLAPlayerResult[];
  selectedFightId: number | "all";
  gameVersion: GameVersionId;
}) {
  const [openRaider, setOpenRaider] = useState<number | null>(null);
  const [allItems, setAllItems] = useState(false);
  const { splitsElixirs } = getGameVersion(gameVersion);
  useWowheadTooltips([players, selectedFightId, openRaider, allItems]);

  const rows = useMemo(
    () =>
      players
        .flatMap((player): Row[] => {
          const state = consumableState(player, selectedFightId);
          return state ? [{ player, state }] : [];
        })
        .sort(
          (a, b) =>
            gapsIn(b.state).length - gapsIn(a.state).length ||
            unused(b.state).length - unused(a.state).length ||
            a.player.name.localeCompare(b.player.name),
        ),
    [players, selectedFightId],
  );
  const gaps = useMemo(() => raidGaps(rows, gameVersion), [rows, gameVersion]);
  const items = useMemo(() => raidItems(rows), [rows]);

  // The uptime table under this says so.
  if (rows.length === 0) return null;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        {gaps.length > 0 && (
          <BentoPanel as="h3" title="Went without">
            <ul className="space-y-4">
              {gaps.map(({ icon, label, missing }) => (
                <li key={label} className="flex items-center gap-3">
                  <GameSlot icon={icon} />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="flex justify-between gap-3">
                      <span className="min-w-0 font-medium">{label}</span>
                      <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                        {missing} of {rows.length} raiders
                      </span>
                    </p>
                    <ComparisonBar kind="missing" percent={(missing / rows.length) * 100} className="h-1.5" />
                  </div>
                </li>
              ))}
            </ul>
          </BentoPanel>
        )}
        {items.length > 0 && (
          <BentoPanel
            as="h3"
            title="What the raid used"
            className={gaps.length === 0 ? "lg:col-span-2" : undefined}
            action={
              items.length > MAX_RAID_ITEMS && (
                <button type="button" className="link cursor-pointer text-sm" onClick={() => setAllItems(!allItems)}>
                  {allItems ? "Show fewer" : `Show all ${items.length}`}
                </button>
              )
            }
          >
            <ul className="space-y-3 text-sm">
              {items.slice(0, allItems ? undefined : MAX_RAID_ITEMS).map(([key, { item, raiders }]) => (
                <li key={key} className="flex items-center gap-3">
                  <GameSlot size="sm" icon={item.icon} />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{item.name}</span>
                    {item.gives && <span className="text-muted-foreground"> {item.gives}</span>}
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {raiders} {raiders === 1 ? "raider" : "raiders"}
                  </span>
                </li>
              ))}
            </ul>
          </BentoPanel>
        )}
      </div>

      <div className="space-y-3">
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          {rows.some(({ state }) => state.pulls > 1)
            ? "Gold was used on every kill, grey on none. A plain frame is some of them."
            : "Gold was used, grey wasn't."}
          <Hint label="About this list">
            {gameVersion === "forever"
              ? "Each raider is checked for what their spec can use. A flask stacks with elixirs. Of two elixirs that give the same thing, only the stronger counts. Only no flask or elixir, no food and no weapon buff count as missing."
              : splitsElixirs
                ? "A flask counts as both a battle and a guardian elixir."
                : "Elixirs count in place of a flask."}
          </Hint>
        </p>
        <AccordionList>
          {rows.map(({ player, state }) => {
            const expanded = openRaider === player.sourceId;
            return (
              <PlayerAccordionRow
                key={player.sourceId}
                name={player.name}
                className={player.className}
                spec={player.spec}
                isExpanded={expanded}
                onToggle={() => setOpenRaider(expanded ? null : player.sourceId)}
                summary={<Summary state={state} gameVersion={gameVersion} />}
              >
                <RaiderDetail state={state} gameVersion={gameVersion} />
              </PlayerAccordionRow>
            );
          })}
        </AccordionList>
      </div>
    </div>
  );
}
