"use client";

import { Fragment, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { CLAConsumableDetail, CLAConsumableRow, CLAFightMeta, CLAPlayerResult } from "@/lib/cla-types";
import { classColor } from "@/lib/constants";
import { classIcon } from "@/lib/game-art";
import { cn } from "@/lib/utils";
import { uptimeColor } from "./CLABuffTable";
import GameSlot from "./GameSlot";
import ScrollTable, { STICKY_COLUMN, STICKY_HEAD } from "./ScrollTable";
import SortableTableHead, { type SortState } from "./SortableTableHead";

const withUptime = ({ spellName, uptimePercent }: CLAConsumableDetail) => `${spellName} (${uptimePercent.toFixed(0)}%)`;

/** What a raider ran on one kill: "Flask of Supreme Power (100%), no food". */
function describeConsumables(c: CLAConsumableRow): string {
  const elixirs = [c.battleElixir, c.guardianElixir].filter((e) => e.present).concat(c.elixirs);
  const bottles = c.flask.present ? [c.flask] : elixirs;
  return [
    bottles.length > 0 ? bottles.map(withUptime).join(", ") : "no flask or elixir",
    c.food.present ? withUptime(c.food) : "no food",
  ].join(", ");
}

/** Null when the raider took part in none of the kills. */
function averageUptime({ fightData }: CLAPlayerResult): number | null {
  if (fightData.length === 0) return null;
  return fightData.reduce((sum, fd) => sum + fd.consumables.averageUptime, 0) / fightData.length;
}

/** Every raider's consumables, kill by kill. */
export default function CLABuffComparison({ players, fights }: { players: CLAPlayerResult[]; fights: CLAFightMeta[] }) {
  const [openId, setOpenId] = useState<number | null>(null);
  // Lowest first: the raiders to talk to.
  const [sort, setSort] = useState<SortState<"name" | "average">>({ key: "average", dir: "asc" });
  const rows = useMemo(() => {
    const direction = sort.dir === "asc" ? 1 : -1;
    return players
      .map((player) => ({ player, average: averageUptime(player) }))
      .sort((a, b) => {
        const byName = a.player.name.localeCompare(b.player.name);
        if (sort.key === "name") return direction * byName;
        // No data is neither good nor bad, so it stays at the end.
        if (a.average === null || b.average === null) {
          return Number(a.average === null) - Number(b.average === null) || byName;
        }
        return direction * (a.average - b.average) || byName;
      });
  }, [players, sort]);
  const head = `${STICKY_HEAD} h-11 px-3 py-2 text-xs leading-tight font-medium text-muted-foreground`;

  return (
    <div className="space-y-3">
      <p className="flex flex-wrap gap-x-5 text-sm text-muted-foreground">
        <span>Consumable uptime on each kill</span>
        <span aria-hidden>— not in that kill</span>
      </p>
      <ScrollTable label="Consumable uptime on each boss kill" contained>
        <thead>
          <tr>
            <SortableTableHead
              label="Raider"
              sortKey="name"
              sort={sort}
              onSort={setSort}
              className="left-0 z-30 min-w-36"
            />
            {fights.map((fight) => (
              <th key={fight.id} scope="col" className={cn(head, "min-w-20 text-right")}>
                {fight.name}
              </th>
            ))}
            <SortableTableHead label="Average" sortKey="average" sort={sort} onSort={setSort} align="right" />
          </tr>
        </thead>
        <tbody>
          {rows.map(({ player, average }) => {
            const { fightData } = player;
            const open = openId === player.sourceId;
            return (
              <Fragment key={player.sourceId}>
                <tr className="group/row hover:bg-surface-2">
                  <th scope="row" className={`${STICKY_COLUMN} px-2 py-1 text-left font-normal`}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenId(open ? null : player.sourceId)}
                      className="flex min-h-10 max-w-40 cursor-pointer items-center gap-2 after:absolute after:inset-0 focus-visible:-outline-offset-2 sm:max-w-56"
                    >
                      <ChevronRight
                        aria-hidden
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground transition-transform",
                          open && "rotate-90",
                        )}
                      />
                      <GameSlot size="sm" icon={classIcon(player.className)} />
                      <span
                        className="truncate font-medium underline-offset-2 group-hover/row:underline"
                        style={{ color: classColor(player.className) }}
                      >
                        {player.name}
                      </span>
                    </button>
                  </th>
                  {fights.map((fight) => {
                    const uptime = fightData.find((f) => f.fightId === fight.id)?.consumables.averageUptime;
                    return (
                      <td key={fight.id} className="px-3 py-1 text-right tabular-nums">
                        {uptime === undefined ? (
                          <span className="text-muted-foreground">
                            <span aria-hidden>—</span>
                            <span className="sr-only">Not in this kill</span>
                          </span>
                        ) : (
                          <span className={uptimeColor(uptime)}>{uptime.toFixed(0)}%</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-3 py-1 text-right tabular-nums">
                    {average === null ? (
                      <span className="text-muted-foreground">No data</span>
                    ) : (
                      <span className={uptimeColor(average)}>{average.toFixed(0)}%</span>
                    )}
                  </td>
                </tr>
                {open && (
                  <tr>
                    <td colSpan={fights.length + 2} className="bg-surface-0 p-0">
                      <ul className="sticky left-0 w-[min(100%,calc(100vw-2.5rem))] space-y-1 px-4 py-3 text-sm">
                        {fights.map((fight) => {
                          const attended = fightData.find((f) => f.fightId === fight.id);
                          if (!attended) return null;
                          return (
                            <li key={fight.id}>
                              <span className="font-medium">{fight.name}:</span>{" "}
                              <span className="text-muted-foreground">{describeConsumables(attended.consumables)}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </ScrollTable>
    </div>
  );
}
