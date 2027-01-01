"use client";

import { useEffect, useMemo, useRef } from "react";
import { Link2 } from "lucide-react";
import posthog from "@/lib/analytics";
import { computeAwards, MIN_AWARDS_FOR_CARD } from "@/lib/awards-engine";
import { activityColor, classColor, ROLE_SORT_ORDER } from "@/lib/constants";
import { formatCompact } from "@/lib/format-compact";
import { classIcon } from "@/lib/game-art";
import { getGameVersion, type GameVersionId } from "@/lib/game-versions";
import type { Pull } from "@/lib/pull-label";
import { buildAwardsShareUrl, buildAwardsOgPath } from "@/lib/share-links";
import { spacedName } from "@/lib/utils";
import type { RaidOverviewResult, RaidPlayerMetrics, RaidRole } from "@/lib/wcl-types";
import CopyButton from "./CopyButton";
import GameSlot from "./GameSlot";
import MissedBuffs, { type MissedBuffsProps } from "./MissedBuffs";
import PosterHeading from "./PosterHeading";
import { DeathLog, HealerPanel, RaidBuffs, TalkToThese } from "./RaidPanels";
import RaidStage from "./RaidStage";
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

/** Only trouble gets a colour, so the raiders to talk to stand out. */
function countColor(count: number, badFrom: number): string {
  if (count === 0) return "text-muted-foreground";
  return count >= badFrom ? "text-status-bad" : "text-status-warn";
}

export default function RaidOverview({
  data,
  sort,
  onSort,
  onPlayerClick,
  reportCode,
  fight,
  prep,
  openAwards,
}: {
  data: RaidOverviewResult;
  sort: RosterSort;
  onSort: (sort: RosterSort) => void;
  onPlayerClick: (sourceId: number) => void;
  reportCode: string;
  fight: Pull | null;
  /** Buffs over the whole log, not only this pull. */
  prep: MissedBuffsProps;
  openAwards?: boolean;
}) {
  const roles = ROLE_WORDS.flatMap(([role, one, many]) => {
    const count = data.players.filter((p) => p.role === role).length;
    return count > 0 ? [`${count} ${count === 1 ? one : many}`] : [];
  });

  // The report knows the pull before the raid is loaded, and how it ended.
  const pull = fight ?? {
    name: data.encounterName,
    encounterID: 0,
    kill: false,
    bossPercentage: 0,
    duration: data.fightDuration,
  };

  if (data.players.length === 0) {
    return (
      <RaidStage fight={pull}>
        <div className="space-y-1">
          <p className="text-heading-lg">No player data for this pull</p>
          <p className="text-stage-muted">Pick another pull above.</p>
        </div>
      </RaidStage>
    );
  }

  // Over a single pull it would only repeat the roster.
  const hasMorePulls = prep.pullCount > 1;
  const sections = [
    { id: "roster", label: "Roster", shown: true },
    { id: "all-pulls", label: "Buffs on every pull", shown: hasMorePulls },
    { id: "deaths", label: "Deaths", shown: data.deathTimeline.length > 0 },
    { id: "healers", label: "Healers", shown: data.healerMetrics.length > 0 },
    { id: "raid-buffs", label: "Raid buffs", shown: data.raidBuffCoverage.length > 0 },
  ].filter((s) => s.shown);

  return (
    <div className="arrive space-y-5">
      <RaidStage fight={pull} facts={roles.join(", ")}>
        {/* Awards come first: the link people share opens here. */}
        <AwardsPanel data={data} reportCode={reportCode} fight={fight} openAwards={openAwards} />
        <nav aria-label="On this page" className="flex flex-wrap gap-x-6 border-t border-border pt-4 text-sm">
          {sections.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              className="inline-flex min-h-11 items-center text-stage-muted underline underline-offset-4 hover:text-foreground"
            >
              {label}
            </a>
          ))}
        </nav>
      </RaidStage>

      <TalkToThese players={data.players} gameVersion={data.gameVersion} onPlayerClick={onPlayerClick} />

      <Roster
        players={data.players}
        gameVersion={data.gameVersion}
        sort={sort}
        onSort={onSort}
        onPlayerClick={onPlayerClick}
      />

      {hasMorePulls && <MissedBuffs {...prep} />}

      <div className="grid grid-cols-1 gap-5 pt-5 lg:grid-cols-2">
        {data.deathTimeline.length > 0 && <DeathLog deaths={data.deathTimeline} fightDuration={data.fightDuration} />}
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
    <section id="roster" aria-labelledby="roster-heading" className="space-y-4 pt-8">
      <div className="space-y-1.5">
        <PosterHeading as="h3" id="roster-heading" className="text-[clamp(1.75rem,3vw,2.5rem)]">
          Roster
        </PosterHeading>
        <p className="text-muted-foreground">Pick a raider to see their fixes.</p>
      </div>
      <ScrollTable label="Roster">
        <thead>
          <tr>
            <SortableTableHead {...head} label="Raider" sortKey="name" className="left-0 z-30 min-w-40" />
            <SortableTableHead {...head} label="Role" sortKey="role" className="max-sm:hidden" />
            <SortableTableHead {...head} label="DPS / HPS" sortKey="throughput" firstDir="desc" align="right" />
            <SortableTableHead {...head} label="Deaths" sortKey="deaths" firstDir="desc" align="right" />
            <SortableTableHead {...head} label="Damage taken" sortKey="damageTaken" firstDir="desc" align="right" />
            <SortableTableHead {...head} label="Active" sortKey="activityPercent" align="right" />
            <SortableTableHead
              {...head}
              label={splitsElixirs ? "Flask / elixirs" : "Flask / elixir"}
              sortKey="flask"
              align="center"
            />
            <SortableTableHead {...head} label="Food" sortKey="food" align="center" />
            {hasWeaponBuffs && (
              <SortableTableHead {...head} label="Weapon buff" sortKey="weaponEnhancement" align="center" />
            )}
            <SortableTableHead {...head} label="Enchants" sortKey="missingEnchants" firstDir="desc" align="right" />
            <SortableTableHead {...head} label="ilvl" sortKey="avgItemLevel" firstDir="desc" align="right" />
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => (
            <tr key={p.sourceId} className="group/row hover:bg-surface-2">
              <th scope="row" className={`${STICKY_COLUMN} px-3 py-2 text-left font-normal`}>
                <div className="flex items-center gap-2.5">
                  <GameSlot size="sm" icon={classIcon(p.className)} />
                  <div className="min-w-0">
                    {/* The whole cell is the target. */}
                    <button
                      type="button"
                      data-raider={p.sourceId}
                      onClick={() => onPlayerClick(p.sourceId)}
                      className="block max-w-28 cursor-pointer scroll-mt-12 truncate text-left font-medium underline-offset-2 group-hover/row:underline after:absolute after:inset-0 focus-visible:-outline-offset-2 sm:max-w-56"
                      style={{ color: classColor(p.className) }}
                    >
                      {p.name}
                    </button>
                    <span className="block text-xs text-muted-foreground">{spacedName(p.spec)}</span>
                  </div>
                </div>
              </th>
              <td className="px-3 py-2 max-sm:hidden">
                <RoleBadge role={p.role} />
              </td>
              <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                {formatCompact(p.throughput)}{" "}
                <span className="text-xs text-muted-foreground">{p.role === "Healer" ? "HPS" : "DPS"}</span>
              </td>
              <td className={`px-3 py-2 text-right tabular-nums ${countColor(p.deaths, 2)}`}>{p.deaths}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatCompact(p.avoidableDamage)}</td>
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
              <td className={`px-3 py-2 text-right whitespace-nowrap tabular-nums ${countColor(p.missingEnchants, 3)}`}>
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
  fight: Pull | null;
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
      className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_21rem]"
      data-protected="awards-panel"
    >
      <div className="space-y-6">
        <h3 id="awards-heading" className="text-heading-lg">
          Raid awards
        </h3>
        <ul className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2">
          {result.awards.map((award) => (
            <li key={award.id} className="flex items-start gap-4">
              {/* Gold for praise, iron for a jab. */}
              <GameSlot icon={award.gameIcon} lit={award.tone === "praise"} className="[--slot:3.5rem]" />
              <div className="min-w-0">
                <p className="font-semibold">{award.title}</p>
                <p className="break-words">
                  {award.winners.map((w, i) => (
                    <span key={w.sourceId}>
                      {i > 0 && ", "}
                      <span className="font-medium" style={{ color: classColor(w.className) }}>
                        {w.name}
                      </span>
                    </span>
                  ))}
                  {award.extraWinnerCount > 0 && (
                    <span className="text-stage-muted"> and {award.extraWinnerCount} more</span>
                  )}
                </p>
                <p className="text-sm text-stage-muted tabular-nums">{award.stat}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col items-start gap-4">
        <a
          href={ogPath}
          target="_blank"
          rel="noopener noreferrer"
          className="group block w-full max-w-md space-y-2 text-sm text-stage-muted hover:text-foreground"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ogPath}
            width={1200}
            height={630}
            alt={`Raid awards card for ${fight.name}`}
            loading="lazy"
            className="h-auto w-full rounded-md border border-border transition-colors group-hover:border-foreground/40"
            data-protected="awards-preview"
          />
          <span className="block underline-offset-4 group-hover:underline">Discord preview</span>
        </a>
        <CopyButton
          size="default"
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
    </section>
  );
}
