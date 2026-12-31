"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { CLAPlayerResult, CLAConsumableRow, CLAConsumableDetail } from "@/lib/cla-types";
import { classColor, ROLE_SORT_ORDER } from "@/lib/constants";
import { classIcon } from "@/lib/game-art";
import { getGameVersion, type GameVersionId } from "@/lib/game-versions";
import { spacedName } from "@/lib/utils";
import { TriangleAlert } from "lucide-react";
import BentoPanel from "./BentoPanel";
import GameSlot from "./GameSlot";
import RoleBadge from "./RoleBadge";
import ScrollTable, { STICKY_COLUMN } from "./ScrollTable";
import SortableTableHead, { type SortState } from "./SortableTableHead";

type SortKey =
  | "name"
  | "role"
  | "flask"
  | "battleElixir"
  | "guardianElixir"
  | "elixirs"
  | "food"
  | "weaponEnhancement"
  | "scrolls"
  | "averageUptime";

interface Row {
  player: CLAPlayerResult;
  consumables: CLAConsumableRow;
}

const SORT_VALUE: Record<Exclude<SortKey, "name" | "role">, (c: CLAConsumableRow) => number> = {
  flask: (c) => c.flask.uptimePercent,
  battleElixir: (c) => c.battleElixir.uptimePercent,
  guardianElixir: (c) => c.guardianElixir.uptimePercent,
  elixirs: (c) => c.elixirs.length,
  food: (c) => c.food.uptimePercent,
  weaponEnhancement: (c) => c.weaponEnhancement.uptimePercent,
  scrolls: (c) => c.scrolls.length,
  averageUptime: (c) => c.averageUptime,
};

function compareRows(a: Row, b: Row, key: SortKey): number {
  const byName = a.player.name.localeCompare(b.player.name);
  if (key === "name") return byName;
  if (key === "role") return ROLE_SORT_ORDER[a.player.role] - ROLE_SORT_ORDER[b.player.role] || byName;
  return SORT_VALUE[key](a.consumables) - SORT_VALUE[key](b.consumables);
}

/** Only what falls short gets a colour, at the same point in both consumables tables. */
export function uptimeColor(pct: number): string {
  if (pct >= 95) return "text-muted-foreground";
  if (pct > 0) return "font-medium text-status-warn";
  return "font-medium text-status-bad";
}

const NONE = <span className={uptimeColor(0)}>None</span>;

const COVERED = (
  <span className="text-muted-foreground">
    <span aria-hidden>—</span>
    <span className="sr-only">Covered</span>
  </span>
);

function ConsumableCell({ detail }: { detail: CLAConsumableDetail }) {
  if (!detail.present) return NONE;
  return (
    <span className="inline-flex items-center gap-1" title={detail.spellName}>
      {detail.isSuboptimal && (
        <>
          <TriangleAlert aria-hidden className="size-3.5 text-status-warn" />
          <span className="sr-only">Weaker choice, </span>
        </>
      )}
      <span className={uptimeColor(detail.uptimePercent)}>{detail.uptimePercent.toFixed(0)}%</span>
    </span>
  );
}

/** Elixirs in a game without a battle / guardian split, where a raider can run several. */
function ElixirsCell({ elixirs }: { elixirs: CLAConsumableDetail[] }) {
  if (elixirs.length === 0) return NONE;
  const best = Math.max(...elixirs.map((e) => e.uptimePercent));
  return (
    <span title={elixirs.map((e) => `${e.spellName} (${e.uptimePercent.toFixed(0)}%)`).join("\n")}>
      {elixirs.length > 1 && <span className="text-xs text-muted-foreground">{elixirs.length} elixirs </span>}
      <span className={uptimeColor(best)}>{best.toFixed(0)}%</span>
    </span>
  );
}

function weakerChoices(c: CLAConsumableRow): CLAConsumableDetail[] {
  return [c.flask, c.battleElixir, c.guardianElixir, ...c.elixirs, c.food, c.weaponEnhancement].filter(
    (d) => d.present && d.isSuboptimal,
  );
}

/** Average a CLAConsumableRow field across multiple fights */
function averageConsumables(player: CLAPlayerResult): CLAConsumableRow {
  const fightData = player.fightData;
  if (fightData.length === 1) return fightData[0].consumables;

  const n = fightData.length;
  const avgDetail = (getter: (c: CLAConsumableRow) => CLAConsumableDetail): CLAConsumableDetail => {
    const details = fightData.map((fd) => getter(fd.consumables));
    const avgUptime = details.reduce((s, d) => s + d.uptimePercent, 0) / n;
    const sample = details.find((d) => d.present) ?? details[0];
    return {
      present: details.some((d) => d.present),
      uptimePercent: Math.round(avgUptime * 10) / 10,
      spellId: sample.spellId,
      spellName: sample.spellName,
      isSuboptimal: sample.isSuboptimal,
      suboptimalReason: sample.suboptimalReason,
    };
  };

  const avgList = (getter: (c: CLAConsumableRow) => CLAConsumableDetail[]): CLAConsumableDetail[] => {
    const byId = new Map<number, { total: number; detail: CLAConsumableDetail }>();
    for (const detail of fightData.flatMap((fd) => getter(fd.consumables))) {
      const existing = byId.get(detail.spellId);
      if (existing) existing.total += detail.uptimePercent;
      else byId.set(detail.spellId, { total: detail.uptimePercent, detail });
    }
    return Array.from(byId.values()).map(({ total, detail }) => ({
      ...detail,
      uptimePercent: Math.round((total / n) * 10) / 10,
    }));
  };

  const avgUptime = fightData.reduce((s, fd) => s + fd.consumables.averageUptime, 0) / n;

  return {
    flask: avgDetail((c) => c.flask),
    battleElixir: avgDetail((c) => c.battleElixir),
    guardianElixir: avgDetail((c) => c.guardianElixir),
    food: avgDetail((c) => c.food),
    weaponEnhancement: avgDetail((c) => c.weaponEnhancement),
    elixirs: avgList((c) => c.elixirs),
    scrolls: avgList((c) => c.scrolls),
    averageUptime: Math.round(avgUptime * 10) / 10,
  };
}

/** Null when the raider took no part in the selected pull, or in any of the kills. */
function getPlayerConsumables(player: CLAPlayerResult, selectedFightId: number | "all"): CLAConsumableRow | null {
  if (selectedFightId === "all") return player.fightData.length > 0 ? averageConsumables(player) : null;
  return player.fightData.find((f) => f.fightId === selectedFightId)?.consumables ?? null;
}

function Cell({ children }: { children: ReactNode }) {
  return <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">{children}</td>;
}

export default function CLABuffTable({
  players,
  selectedFightId,
  gameVersion,
}: {
  players: CLAPlayerResult[];
  selectedFightId: number | "all";
  gameVersion: GameVersionId;
}) {
  const { hasWeaponEnhancements, splitsElixirs } = getGameVersion(gameVersion);
  const [sort, setSort] = useState<SortState<SortKey>>({ key: "role", dir: "asc" });
  const averaged = selectedFightId === "all";

  const rows = useMemo(() => {
    const present = players.flatMap((player) => {
      const consumables = getPlayerConsumables(player, selectedFightId);
      return consumables ? [{ player, consumables }] : [];
    });
    return present.sort((a, b) => (sort.dir === "asc" ? compareRows(a, b, sort.key) : compareRows(b, a, sort.key)));
  }, [players, selectedFightId, sort]);

  const absent = players.filter((p) => !getPlayerConsumables(p, selectedFightId));
  const weaker = rows.flatMap(({ player, consumables }) =>
    weakerChoices(consumables).map((detail) => ({ player, detail })),
  );

  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        This log has no buffs or gear for anyone on {averaged ? "these kills" : "this pull"}.
      </p>
    );
  }

  // The first click on a column puts the lowest first: the raiders to talk to.
  const head = { sort, onSort: setSort, align: "right" as const };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <p className="flex flex-wrap gap-x-5 text-sm text-muted-foreground">
          <span>Uptime{averaged ? " across these kills" : " on this pull"}</span>
          <span aria-hidden>— covered by a flask or elixir</span>
        </p>
        <ScrollTable label="Consumable uptime">
          <thead>
            <tr>
              <SortableTableHead
                {...head}
                align="left"
                label="Raider"
                sortKey="name"
                className="left-0 z-30 min-w-40"
              />
              <SortableTableHead {...head} align="left" label="Role" sortKey="role" className="max-sm:hidden" />
              <SortableTableHead {...head} label="Flask" sortKey="flask" />
              {splitsElixirs ? (
                <>
                  <SortableTableHead {...head} label="Battle elixir" sortKey="battleElixir" />
                  <SortableTableHead {...head} label="Guardian elixir" sortKey="guardianElixir" />
                </>
              ) : (
                <SortableTableHead {...head} label="Elixirs" sortKey="elixirs" />
              )}
              <SortableTableHead {...head} label="Food" sortKey="food" />
              {hasWeaponEnhancements && <SortableTableHead {...head} label="Weapon buff" sortKey="weaponEnhancement" />}
              <SortableTableHead {...head} label="Scrolls" sortKey="scrolls" firstDir="desc" />
              <SortableTableHead {...head} label="Average" sortKey="averageUptime" />
            </tr>
          </thead>
          <tbody>
            {rows.map(({ player, consumables: c }) => {
              const anyElixir = c.battleElixir.present || c.guardianElixir.present || c.elixirs.length > 0;
              return (
                <tr key={player.sourceId} className="group/row hover:bg-surface-2">
                  <th scope="row" className={`${STICKY_COLUMN} px-3 py-2 text-left font-normal`}>
                    <span className="flex items-center gap-2.5">
                      <GameSlot size="sm" icon={classIcon(player.className)} />
                      <span className="min-w-0">
                        <span
                          className="block max-w-28 truncate font-medium sm:max-w-56"
                          style={{ color: classColor(player.className) }}
                        >
                          {player.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {spacedName(player.spec)}
                          {averaged &&
                            ` · ${player.fightData.length} ${player.fightData.length === 1 ? "kill" : "kills"}`}
                        </span>
                      </span>
                    </span>
                  </th>
                  <td className="px-3 py-2 max-sm:hidden">
                    <RoleBadge role={player.role} />
                  </td>
                  <Cell>{!c.flask.present && anyElixir ? COVERED : <ConsumableCell detail={c.flask} />}</Cell>
                  {splitsElixirs ? (
                    <>
                      <Cell>
                        {!c.battleElixir.present && c.flask.present ? (
                          COVERED
                        ) : (
                          <ConsumableCell detail={c.battleElixir} />
                        )}
                      </Cell>
                      <Cell>
                        {!c.guardianElixir.present && c.flask.present ? (
                          COVERED
                        ) : (
                          <ConsumableCell detail={c.guardianElixir} />
                        )}
                      </Cell>
                    </>
                  ) : (
                    <Cell>
                      {c.elixirs.length === 0 && c.flask.present ? COVERED : <ElixirsCell elixirs={c.elixirs} />}
                    </Cell>
                  )}
                  <Cell>
                    <ConsumableCell detail={c.food} />
                  </Cell>
                  {hasWeaponEnhancements && (
                    <Cell>
                      <ConsumableCell detail={c.weaponEnhancement} />
                    </Cell>
                  )}
                  <Cell>
                    <span className="text-muted-foreground">
                      {c.scrolls.length > 0
                        ? c.scrolls.map((s) => s.spellName.replace(/Scroll of /, "").replace(/ VIII| V/, "")).join(", ")
                        : "None"}
                    </span>
                  </Cell>
                  <Cell>
                    <span className={uptimeColor(c.averageUptime)}>{c.averageUptime.toFixed(0)}%</span>
                  </Cell>
                </tr>
              );
            })}
          </tbody>
        </ScrollTable>
        {absent.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Not in {averaged ? "any of these kills" : "this pull"}: {absent.map((p) => p.name).join(", ")}.
          </p>
        )}
      </div>

      {weaker.length > 0 && (
        <BentoPanel as="h3" title="Weaker choices">
          <ul className="divide-y divide-border">
            {weaker.map(({ player, detail }, i) => (
              <li key={i} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <GameSlot icon={classIcon(player.className)} />
                <div className="min-w-0">
                  <p className="break-words">
                    <span className="font-medium" style={{ color: classColor(player.className) }}>
                      {player.name}
                    </span>
                    : {detail.spellName}
                  </p>
                  <p className="text-sm text-muted-foreground">{detail.suboptimalReason}</p>
                </div>
              </li>
            ))}
          </ul>
        </BentoPanel>
      )}
    </div>
  );
}
