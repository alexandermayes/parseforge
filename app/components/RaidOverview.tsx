"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DeathDetail, HealerMetrics, RaidBuffCoverage, RaidOverviewResult, RaidPlayerMetrics, RaidRole } from "@/lib/wcl-types";
import { getGameVersion, type GameVersionId } from "@/lib/game-versions";
import { activityColor, classColor, overhealColor, ROLE_SORT_ORDER } from "@/lib/constants";
import { formatFightTime, spacedName } from "@/lib/utils";
import { Link2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { computeAwards, MIN_AWARDS_FOR_CARD } from "@/lib/awards-engine";
import { outcomeText } from "@/lib/pull-label";
import { buildAwardsShareUrl, buildAwardsOgPath } from "@/lib/share-links";
import posthog from "posthog-js";
import ComparisonBar from "./ComparisonBar";
import CopyButton from "./CopyButton";
import RoleBadge from "./RoleBadge";
import ScrollTable, { STICKY_COLUMN } from "./ScrollTable";
import SortableTableHead, { type SortState } from "./SortableTableHead";
import StatusMark from "./StatusMark";

type SortKey =
  | "name"
  | "role"
  | "throughput"
  | "deaths"
  | "damageTaken"
  | "activityPercent"
  | "flask"
  | "food"
  | "weaponEnhancement"
  | "missingEnchants"
  | "avgItemLevel";

export type RosterSort = SortState<SortKey>;
export const DEFAULT_ROSTER_SORT: RosterSort = { key: "role", dir: "asc" };

type Fight = { id: number; name: string; kill: boolean; bossPercentage: number };

/** Missing before present, with what doesn't apply last. */
const prepRank = (value: boolean | null) => (value === null ? 2 : value ? 1 : 0);

const SORT_VALUE: Record<Exclude<SortKey, "name" | "role">, (p: RaidPlayerMetrics) => number> = {
  throughput: (p) => p.throughput,
  deaths: (p) => p.deaths,
  // Total damage taken. The field's name promises more than it holds.
  damageTaken: (p) => p.avoidableDamage,
  activityPercent: (p) => p.activityPercent,
  flask: (p) => prepRank(p.consumables.flask),
  food: (p) => prepRank(p.consumables.food),
  weaponEnhancement: (p) => prepRank(p.consumables.weaponEnhancement),
  missingEnchants: (p) => p.missingEnchants,
  avgItemLevel: (p) => p.avgItemLevel,
};

function comparePlayers(key: SortKey) {
  if (key === "name") return (a: RaidPlayerMetrics, b: RaidPlayerMetrics) => a.name.localeCompare(b.name);
  if (key === "role") {
    return (a: RaidPlayerMetrics, b: RaidPlayerMetrics) =>
      ROLE_SORT_ORDER[a.role] - ROLE_SORT_ORDER[b.role] || b.throughput - a.throughput;
  }
  const value = SORT_VALUE[key];
  return (a: RaidPlayerMetrics, b: RaidPlayerMetrics) => value(a) - value(b);
}

const ROLE_WORDS: [RaidRole, string, string][] = [
  ["Tank", "tank", "tanks"],
  ["Healer", "healer", "healers"],
  ["Caster", "caster", "casters"],
  ["Physical", "physical DPS", "physical DPS"],
];

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return Math.round(n).toLocaleString("en-US");
}

/** Only trouble gets a colour, so the raiders to talk to stand out. */
function countColor(count: number, badFrom: number): string {
  if (count === 0) return "text-muted-foreground";
  return count >= badFrom ? "text-status-bad" : "text-status-warn";
}

export function RaidOverviewLoading({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-5">
      {children}
      <div aria-hidden className="space-y-5">
        <Skeleton className="h-72" />
        <Skeleton className="h-[30rem]" />
      </div>
    </div>
  );
}

export default function RaidOverview({
  data,
  sort,
  onSort,
  onPlayerClick,
  reportCode,
  fight,
  openAwards,
}: {
  data: RaidOverviewResult;
  sort: RosterSort;
  onSort: (sort: RosterSort) => void;
  onPlayerClick: (sourceId: number) => void;
  reportCode: string;
  fight: Fight | null;
  openAwards?: boolean;
}) {
  const roles = ROLE_WORDS.flatMap(([role, one, many]) => {
    const count = data.players.filter((p) => p.role === role).length;
    return count > 0 ? [`${count} ${count === 1 ? one : many}`] : [];
  });

  const header = (
    <div className="space-y-1">
      <h2 className="text-xl font-semibold tracking-tight">{data.encounterName}</h2>
      <p className="text-sm text-muted-foreground">
        {fight && (
          <>
            <span className={fight.kill ? "font-medium text-status-good" : "font-medium text-foreground"}>
              {outcomeText(fight)}
            </span>{" "}
            &middot;{" "}
          </>
        )}
        {formatFightTime(data.fightDuration)}
        {roles.length > 0 && <> &middot; {roles.join(", ")}</>}
      </p>
    </div>
  );

  if (data.players.length === 0) {
    return (
      <div className="space-y-5">
        {header}
        <div className="space-y-1">
          <p className="font-medium">No player data for this pull</p>
          <p className="text-sm text-muted-foreground">
            The log has the pull but not who was in it. Pick another pull above.
          </p>
        </div>
      </div>
    );
  }

  const sections = [
    { id: "roster", label: "Roster", shown: true },
    { id: "deaths", label: "Deaths", shown: data.deathTimeline.length > 0 },
    { id: "healers", label: "Healers", shown: data.healerMetrics.length > 0 },
    { id: "raid-buffs", label: "Raid buffs", shown: data.raidBuffCoverage.length > 0 },
  ].filter((s) => s.shown);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        {header}
        <nav aria-label="On this page" className="-mx-2 flex flex-wrap text-sm">
          {sections.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              className="inline-flex h-9 items-center rounded-md px-2 text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              {label}
            </a>
          ))}
        </nav>
      </div>

      {/* Awards stay ahead of the roster: the link people share opens here. */}
      <AwardsPanel data={data} reportCode={reportCode} fight={fight} openAwards={openAwards} />

      <Roster players={data.players} gameVersion={data.gameVersion} sort={sort} onSort={onSort} onPlayerClick={onPlayerClick} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {data.deathTimeline.length > 0 && (
          <DeathLog deaths={data.deathTimeline} fightDuration={data.fightDuration} />
        )}
        {data.healerMetrics.length > 0 && <HealerPanel healers={data.healerMetrics} />}
        {data.raidBuffCoverage.length > 0 && <RaidBuffs buffs={data.raidBuffCoverage} />}
      </div>
    </div>
  );
}

function Roster({
  players,
  gameVersion,
  sort,
  onSort,
  onPlayerClick,
}: {
  players: RaidPlayerMetrics[];
  gameVersion: GameVersionId;
  sort: RosterSort;
  onSort: (sort: RosterSort) => void;
  onPlayerClick: (sourceId: number) => void;
}) {
  const sorted = useMemo(() => {
    const compare = comparePlayers(sort.key);
    return [...players].sort((a, b) => (sort.dir === "asc" ? compare(a, b) : compare(b, a)));
  }, [players, sort]);

  // Where elixirs come in pairs, one on its own doesn't count.
  const { splitsElixirs } = getGameVersion(gameVersion);
  const flaskLabel = splitsElixirs ? "Flask, or battle and guardian elixir" : "Flask or elixir";
  // Games without oils, stones or poisons have nothing to show in this column.
  const hasWeaponBuffs = players.some((p) => p.consumables.weaponEnhancement !== null);
  const head = { sort, onSort };

  return (
    <section id="roster" aria-labelledby="roster-heading" className="space-y-3">
      <div className="space-y-1">
        <h3 id="roster-heading" className="text-heading">
          Roster
        </h3>
        <p className="text-sm text-muted-foreground">
          Pick a raider to see what to change. Pick a column to sort by it.
        </p>
      </div>
      <ScrollTable label="Roster">
        <thead>
          <tr>
            <SortableTableHead {...head} label="Raider" sortKey="name" className="left-0 z-30 min-w-36" />
            <SortableTableHead {...head} label="Role" sortKey="role" className="max-sm:hidden" />
            <SortableTableHead {...head} label="DPS / HPS" sortKey="throughput" firstDir="desc" align="right" />
            <SortableTableHead {...head} label="Deaths" sortKey="deaths" firstDir="desc" align="right" />
            <SortableTableHead {...head} label="Damage taken" sortKey="damageTaken" firstDir="desc" align="right" />
            <SortableTableHead {...head} label="Active" sortKey="activityPercent" align="right" />
            <SortableTableHead {...head} label={splitsElixirs ? "Flask / elixirs" : "Flask / elixir"} sortKey="flask" align="center" />
            <SortableTableHead {...head} label="Food" sortKey="food" align="center" />
            {hasWeaponBuffs && (
              <SortableTableHead {...head} label="Weapon buff" sortKey="weaponEnhancement" align="center" />
            )}
            <SortableTableHead {...head} label="Enchants" sortKey="missingEnchants" firstDir="desc" align="right" />
            <SortableTableHead {...head} label="Item level" sortKey="avgItemLevel" firstDir="desc" align="right" />
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => (
            <tr key={p.sourceId} className="group/row hover:bg-surface-2">
              <th scope="row" className={`${STICKY_COLUMN} px-3 py-2 text-left font-normal`}>
                {/* The whole cell is the target. */}
                <button
                  type="button"
                  data-raider={p.sourceId}
                  onClick={() => onPlayerClick(p.sourceId)}
                  className="block max-w-32 cursor-pointer scroll-mt-12 truncate text-left font-medium underline-offset-2 group-hover/row:underline after:absolute after:inset-0 focus-visible:-outline-offset-2 sm:max-w-56"
                  style={{ color: classColor(p.className) }}
                >
                  {p.name}
                </button>
                <span className="block text-xs text-muted-foreground">{spacedName(p.spec)}</span>
              </th>
              <td className="px-3 py-2 max-sm:hidden">
                <RoleBadge role={p.role} />
              </td>
              <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                {formatNumber(p.throughput)}{" "}
                <span className="text-xs text-muted-foreground">{p.role === "Healer" ? "HPS" : "DPS"}</span>
              </td>
              <td className={`px-3 py-2 text-right tabular-nums ${countColor(p.deaths, 2)}`}>{p.deaths}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatNumber(p.avoidableDamage)}</td>
              <td className={`px-3 py-2 text-right tabular-nums ${activityColor(p.activityPercent)}`}>
                {p.activityPercent.toFixed(0)}%
              </td>
              <td className="px-3 py-2 text-center">
                <StatusMark value={p.consumables.flask} label={flaskLabel} />
              </td>
              <td className="px-3 py-2 text-center">
                <StatusMark value={p.consumables.food} label="Food" />
              </td>
              {hasWeaponBuffs && (
                <td className="px-3 py-2 text-center">
                  <StatusMark value={p.consumables.weaponEnhancement} label="Weapon buff" />
                </td>
              )}
              <td
                className={`px-3 py-2 text-right whitespace-nowrap tabular-nums ${countColor(p.missingEnchants, 3)}`}
              >
                {p.missingEnchants === 0 ? "All" : `${p.missingEnchants} missing`}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {p.avgItemLevel || <span className="text-muted-foreground">Unknown</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </ScrollTable>
    </section>
  );
}

function AwardsPanel({
  data,
  reportCode,
  fight,
  openAwards,
}: {
  data: RaidOverviewResult;
  reportCode: string;
  fight: Fight | null;
  openAwards?: boolean;
}) {
  const containerRef = useRef<HTMLElement>(null);

  // The same function draws the /og image, so the two can't disagree, and
  // nothing more is fetched (D-06/D-08).
  const result = useMemo(
    () =>
      fight
        ? computeAwards(data, {
            name: fight.name,
            outcome: { kill: fight.kill, bossPercentage: fight.bossPercentage },
          })
        : null,
    [data, fight],
  );

  // An awards link opens on the awards, once.
  useEffect(() => {
    if (openAwards) containerRef.current?.scrollIntoView({ block: "nearest" });
    // Intentionally runs once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!fight || !result || result.awards.length < MIN_AWARDS_FOR_CARD) return null;

  const ogPath = buildAwardsOgPath({ reportCode, fightId: fight.id });

  return (
    <section
      ref={containerRef}
      aria-labelledby="awards-heading"
      className="surface-card p-4 sm:p-5"
      data-protected="awards-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 id="awards-heading" className="text-heading">
          Raid awards
        </h3>
        <CopyButton
          icon={<Link2 aria-hidden />}
          data-protected="share-awards"
          getText={() => buildAwardsShareUrl(window.location.origin, { reportCode, fightId: fight.id })}
          onCopied={() =>
            posthog.capture("share_action", {
              kind: "awards_link",
              report_code: reportCode,
              fight_id: fight.id,
              tab: "raid",
            })
          }
        >
          Copy awards link
        </CopyButton>
      </div>

      <div className="mt-3 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ul className="divide-y divide-border text-sm">
          {result.awards.map((award) => (
            <li
              key={award.id}
              className="grid grid-cols-[1.5rem_auto_minmax(0,1fr)] gap-x-2 py-2 sm:grid-cols-[1.5rem_11rem_minmax(0,1fr)_auto]"
            >
              <span aria-hidden>{award.icon}</span>
              <span className="font-medium whitespace-nowrap">{award.title}</span>
              <span className="col-span-2 col-start-2 row-start-2 min-w-0 break-words sm:col-span-1 sm:col-start-3 sm:row-start-1">
                {award.winners.map((w, i) => (
                  <span key={w.sourceId}>
                    {i > 0 && ", "}
                    <span style={{ color: classColor(w.className) }}>{w.name}</span>
                  </span>
                ))}
                {award.extraWinnerCount > 0 && (
                  <span className="text-muted-foreground"> and {award.extraWinnerCount} more</span>
                )}
              </span>
              <span className="col-start-3 row-start-1 text-right text-muted-foreground tabular-nums sm:col-start-4">
                {award.stat}
              </span>
            </li>
          ))}
        </ul>

        <a
          href={ogPath}
          target="_blank"
          rel="noopener noreferrer"
          className="block space-y-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ogPath}
            width={1200}
            height={630}
            alt={`Raid awards card for ${fight.name}`}
            loading="lazy"
            className="h-auto w-full rounded-md border border-border"
            data-protected="awards-preview"
          />
          <span className="block">The link shows this card in Discord</span>
        </a>
      </div>
    </section>
  );
}

function HealerPanel({ healers }: { healers: HealerMetrics[] }) {
  const topHps = Math.max(...healers.map((h) => h.hps), 1);

  return (
    <section id="healers" aria-labelledby="healers-heading" className="surface-card space-y-3 p-4 sm:p-5">
      <h3 id="healers-heading" className="text-heading">
        Healers
      </h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th scope="col" className="py-2 text-left font-medium">Healer</th>
            <th scope="col" className="py-2 pl-3 text-right font-medium">HPS</th>
            <th scope="col" className="py-2 pl-3 text-right font-medium">Overheal</th>
            <th scope="col" className="py-2 pl-3 text-right font-medium">Active</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border tabular-nums">
          {healers.map((h) => (
            <tr key={h.sourceId}>
              <th scope="row" className="w-1/2 max-w-0 py-2 text-left font-normal">
                <span className="block truncate font-medium" style={{ color: classColor(h.className) }}>
                  {h.name}
                </span>
                <span className="mt-1 block">
                  <ComparisonBar kind="you" percent={(h.hps / topHps) * 100} className="h-1.5" />
                </span>
              </th>
              <td className="py-2 pl-3 text-right">{formatNumber(h.hps)}</td>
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
    </section>
  );
}

function RaidBuffs({ buffs }: { buffs: RaidBuffCoverage[] }) {
  const missing = buffs.filter((b) => !b.available);
  const covered = buffs.filter((b) => b.available);

  return (
    <section id="raid-buffs" aria-labelledby="buffs-heading" className="surface-card space-y-3 p-4 sm:p-5 lg:col-span-2">
      <div className="space-y-1">
        <h3 id="buffs-heading" className="text-heading">
          Who can bring each raid buff
        </h3>
        <p className="text-sm text-muted-foreground">
          This goes by the classes in the raid. The buff &amp; gear audit shows who actually had them.
        </p>
      </div>
      <ul className="grid gap-x-8 text-sm sm:grid-cols-2">
        {[...missing, ...covered].map((buff) => (
          <li key={buff.buffName} className="space-y-0.5 border-t border-border py-2">
            <p className="font-medium">{buff.buffName}</p>
            {buff.available ? (
              <p className="break-words text-muted-foreground">{buff.providers.join(", ")}</p>
            ) : (
              <p className="text-status-bad">No {spacedName(buff.providedBy)} in the raid</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

const DEATHS_SHOWN = 5;

function DeathLog({ deaths, fightDuration }: { deaths: DeathDetail[]; fightDuration: number }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? deaths : deaths.slice(0, DEATHS_SHOWN);

  return (
    <section id="deaths" aria-labelledby="deaths-heading" className="surface-card space-y-3 p-4 sm:p-5">
      <div className="space-y-1">
        <h3 id="deaths-heading" className="text-heading">
          Deaths
        </h3>
        <p className="text-sm text-muted-foreground">
          {deaths.length === 1 ? "1 death" : `${deaths.length} deaths`}, the first at{" "}
          {formatFightTime(deaths[0].fightTimeMs)}.
        </p>
      </div>

      <div aria-hidden className="relative h-2 overflow-hidden rounded-full bg-surface-3">
        {deaths.map((d, i) => (
          <div
            key={`${d.sourceId}-${i}`}
            className="absolute top-0 h-full w-1 bg-status-bad"
            style={{
              left: `${fightDuration > 0 ? Math.min(99, Math.max(0, (d.fightTimeMs / fightDuration) * 100)) : 0}%`,
            }}
          />
        ))}
      </div>

      <ol className="divide-y divide-border text-sm">
        {shown.map((d, i) => (
          <li key={`${d.sourceId}-${i}`} className="flex gap-3 py-2">
            <span className="w-10 shrink-0 text-muted-foreground tabular-nums">{formatFightTime(d.fightTimeMs)}</span>
            <span className="min-w-0 truncate font-medium" style={{ color: classColor(d.playerClass) }}>
              {d.playerName}
            </span>
          </li>
        ))}
      </ol>

      {deaths.length > DEATHS_SHOWN && (
        <Button variant="outline" size="sm" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
          {expanded ? "Show fewer" : `Show all ${deaths.length} deaths`}
        </Button>
      )}
    </section>
  );
}
