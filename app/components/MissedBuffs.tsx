"use client";

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { classColor, ROLE_SORT_ORDER } from "@/lib/constants";
import { ART, classIcon } from "@/lib/game-art";
import { getGameVersion } from "@/lib/game-versions";
import type { PrepBuff, RaidPrepRaider, RaidPrepResult } from "@/lib/raid-prep";
import { spacedName } from "@/lib/utils";
import GameSlot from "./GameSlot";
import Hint from "./Hint";
import LoadError from "./LoadError";
import LoadingStatus from "./LoadingStatus";
import PosterHeading from "./PosterHeading";
import RoleBadge from "./RoleBadge";
import ScrollTable, { STICKY_COLUMN } from "./ScrollTable";
import SortableTableHead, { type SortState } from "./SortableTableHead";

type SortKey = "name" | "role" | "total" | PrepBuff;

function compareRaiders(a: RaidPrepRaider, b: RaidPrepRaider, { key, dir }: SortState<SortKey>): number {
  const byName = a.name.localeCompare(b.name);
  const sign = dir === "asc" ? 1 : -1;
  if (key === "name") return sign * byName;
  if (key === "role") return sign * (ROLE_SORT_ORDER[a.role] - ROLE_SORT_ORDER[b.role]) || byName;
  const value = (r: RaidPrepRaider) => (key === "total" ? r.totalMissed : (r.missed[key] ?? 0));
  return sign * (value(a) - value(b)) || byName;
}

/** Half of someone's pulls or more is a habit. Less than that is a slip. */
function missedColor(missed: number, pulls: number): string {
  if (missed === 0) return "text-muted-foreground";
  return `font-medium ${missed * 2 >= pulls ? "text-status-bad" : "text-status-warn"}`;
}

/** "all 14 boss pulls", or that it isn't all of them when it isn't. */
function pullsText(pullCount: number, totalPulls: number): string {
  if (pullCount < totalPulls) return `the first ${pullCount} of ${totalPulls} boss pulls`;
  return pullCount === 2 ? "both boss pulls" : `all ${pullCount} boss pulls`;
}

export interface MissedBuffsProps {
  data: RaidPrepResult | null;
  error: unknown;
  loading: boolean;
  check: () => void;
  retry: () => void;
  pullCount: number;
  totalPulls: number;
}

/** How many of the log's boss pulls each raider started without each buff. */
export default function MissedBuffs({
  data,
  error,
  loading,
  check,
  retry,
  pullCount,
  totalPulls,
}: MissedBuffsProps) {
  const resultRef = useRef<HTMLDivElement>(null);
  const pulls = pullsText(pullCount, totalPulls);

  /** The button goes away once it is pressed, so the keyboard's place moves to where the answer lands. */
  function press(action: () => void) {
    resultRef.current?.focus({ preventScroll: true });
    action();
  }

  return (
    <section id="all-pulls" aria-labelledby="all-pulls-heading" className="space-y-4 pt-8">
      <div className="space-y-1.5">
        <PosterHeading as="h3" id="all-pulls-heading" className="text-[clamp(1.75rem,3vw,2.5rem)]">
          Who keeps missing buffs?
        </PosterHeading>
        <p className="text-muted-foreground">
          Pulls started without a buff, out of {pulls}.{" "}
          <Hint label="About this count">
            Checked as each pull starts, the same as the roster, and wipes count too. Each raider counts only the pulls
            the log has their buffs for.
          </Hint>
        </p>
      </div>
      <div ref={resultRef} tabIndex={-1}>
        {loading ? (
          <LoadingStatus icon={ART.flask}>{`Checking buffs on ${pullCount} boss pulls.`}</LoadingStatus>
        ) : error ? (
          <LoadError error={error} onRetry={() => press(retry)} />
        ) : data ? (
          <MissedTable data={data} pulls={pulls} />
        ) : (
          <Button onClick={() => press(check)}>Check every pull</Button>
        )}
      </div>
      <p role="status" className="sr-only">
        {data && !loading ? `Buffs checked on ${pulls}.` : ""}
      </p>
    </section>
  );
}

export function MissedTable({ data, pulls }: { data: RaidPrepResult; pulls: string }) {
  // The most missed first: the raiders to talk to.
  const [sort, setSort] = useState<SortState<SortKey>>({ key: "total", dir: "desc" });
  const { raiders, unrecorded, gameVersion } = data;
  const rows = useMemo(() => [...raiders].sort((a, b) => compareRaiders(a, b, sort)), [raiders, sort]);

  if (raiders.length === 0) {
    return <p className="text-muted-foreground">This log has no buffs for anyone on these pulls.</p>;
  }

  const { splitsElixirs, hasWeaponEnhancements } = getGameVersion(gameVersion);
  const buffs: { key: PrepBuff; label: string }[] = [
    { key: "flask", label: splitsElixirs ? "No flask / elixirs" : "No flask / elixir" },
    { key: "food", label: "No food" },
    ...(hasWeaponEnhancements ? [{ key: "weaponEnhancement" as const, label: "No weapon buff" }] : []),
  ];
  const head = { sort, onSort: setSort };

  return (
    <div className="space-y-3">
      <ScrollTable label={`Missing buffs on ${pulls}`}>
        <thead>
          <tr>
            <SortableTableHead {...head} label="Raider" sortKey="name" className="left-0 z-30 min-w-40" />
            <SortableTableHead {...head} label="Role" sortKey="role" className="max-sm:hidden" />
            {/* Before the buffs it adds up, so a phone shows the column the rows are sorted by. */}
            <SortableTableHead {...head} label="Total" sortKey="total" firstDir="desc" align="right" />
            {buffs.map(({ key, label }) => (
              <SortableTableHead key={key} {...head} label={label} sortKey={key} firstDir="desc" align="right" />
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.sourceId} className="group/row hover:bg-surface-2">
              <th scope="row" className={`${STICKY_COLUMN} px-3 py-2 text-left font-normal`}>
                <span className="flex items-center gap-2.5">
                  <GameSlot size="sm" icon={classIcon(r.className)} />
                  <span className="min-w-0">
                    <span
                      className="block max-w-28 truncate font-medium sm:max-w-56"
                      style={{ color: classColor(r.className) }}
                    >
                      {r.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {spacedName(r.spec)} ·{" "}
                      <span className="whitespace-nowrap">
                        {r.pulls} {r.pulls === 1 ? "pull" : "pulls"}
                      </span>
                    </span>
                  </span>
                </span>
              </th>
              <td className="px-3 py-2 max-sm:hidden">
                <RoleBadge role={r.role} />
              </td>
              <td className="px-3 py-2 text-right font-medium tabular-nums">{r.totalMissed}</td>
              {buffs.map(({ key }) => (
                <td key={key} className={`px-3 py-2 text-right tabular-nums ${missedColor(r.missed[key] ?? 0, r.pulls)}`}>
                  {r.missed[key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </ScrollTable>
      {unrecorded.length > 0 && (
        <p className="text-sm text-muted-foreground">The log has no buffs for {unrecorded.join(", ")}.</p>
      )}
    </div>
  );
}
