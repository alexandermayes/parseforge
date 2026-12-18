"use client";

import { Copy, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AnalysisResult, ImprovementSuggestion, MetricPercentile } from "@/lib/wcl-types";
import type { AnalysisSnapshot } from "@/lib/analysis-history";
import { GRADE_COLORS, percentileColor, type PerformanceGrade } from "@/lib/constants";
import { getGameVersion } from "@/lib/game-versions";
import { describeFix, isGap, nextAction, type PlayerSection } from "@/lib/next-action";
import { buildPlayerShareUrl } from "@/lib/share-links";
import { formatOrdinal, spacedName } from "@/lib/utils";
import { cn } from "@/lib/utils";
import ComparisonBar from "./ComparisonBar";
import CopyButton from "./CopyButton";
import Hint from "./Hint";
import StatusMark from "./StatusMark";
import posthog from "posthog-js";

const categoryLabels: Record<string, string> = {
  dps: "DPS",
  hps: "HPS",
  gear: "Gear",
  consumables: "Consumables",
  casts: "Casts",
  healing: "Healing",
};

const PRIORITY: Record<ImprovementSuggestion["priority"], { label: string; className: string }> = {
  high: { label: "High priority", className: "text-status-bad" },
  medium: { label: "Medium priority", className: "text-status-warn" },
  low: { label: "Low priority", className: "text-muted-foreground" },
};

const whole = (n: number) => Math.round(n).toLocaleString("en-US");
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "\u2212" : ""}${whole(Math.abs(n))}`;

/** Change since the last report, coloured by whether it is an improvement. */
function Delta({ value, suffix = "" }: { value: number; suffix?: string }) {
  if (value === 0) return null;
  return (
    <span className={cn("font-medium", value > 0 ? "text-status-good" : "text-status-bad")}>
      {signed(value)}
      {suffix}
    </span>
  );
}

/** The raider's number as a bar against the median of the top parses. */
function Comparison({ data, metric }: { data: AnalysisResult; metric: string }) {
  const { dps, playerSpec, playerClass, encounterName } = data;
  const who = `${spacedName(playerSpec)} ${spacedName(playerClass)}`;
  if (dps.sampleSize === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No ranked {who} parses on {encounterName} to compare with yet.
      </p>
    );
  }
  const max = Math.max(dps.playerDps, dps.medianDps, 1);
  const gap = dps.gapToMedian;
  const rows = [
    { label: "You", value: dps.playerDps, kind: "you" as const },
    { label: `Top ${dps.sampleSize} median`, value: dps.medianDps, kind: "them" as const },
  ];
  return (
    <div className="max-w-md space-y-2 text-sm">
      <dl className="space-y-2">
        {rows.map(({ label, value, kind }) => (
          <div key={label} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">
              {whole(value)} <span className="text-muted-foreground">{metric}</span>
            </dd>
            <dd aria-hidden className="col-span-2">
              <ComparisonBar kind={kind} percent={(value / max) * 100} />
            </dd>
          </div>
        ))}
      </dl>
      <p className="flex items-center gap-1">
        <span className="font-medium">
          {gap === 0 ? "Level with the median" : `${Math.abs(gap)}% ${gap > 0 ? "below" : "above"} the median`}
        </span>
        <Hint label="About this median">
          The middle of the top {dps.sampleSize} ranked {who} parses on {encounterName}.
        </Hint>
      </p>
    </div>
  );
}

function unrankedReason(kill: boolean | null): string {
  if (kill === false) return "No percentile: wipes aren\u2019t ranked.";
  return "No percentile yet. Warcraft Logs ranks kills on public logs, and a new one can take a few minutes.";
}

function HealerFacts({ healer }: { healer: NonNullable<AnalysisResult["healer"]> }) {
  if (!healer.hasHealing) {
    return <p className="text-sm text-muted-foreground">This log has no healing from you on this pull.</p>;
  }
  const facts = [
    { label: "Overheal", you: healer.overhealPercent, top: healer.topOverhealPercent },
    { label: "Time spent healing", you: healer.activityPercent, top: healer.topActivityPercent },
  ];
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      {facts.map(({ label, you, top }) => (
        <div key={label} className="flex gap-1.5">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="tabular-nums">
            <span className="font-medium">{you}%</span>
            {healer.topSampleCount > 0 && <span className="text-muted-foreground"> (top healers {top}%)</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const METRIC_LABELS: Record<string, string> = {
  activeTime: "Casts per minute",
  consumables: "Consumables",
  enchants: "Enchants",
  talents: "Talents",
  gearMeta: "Popular gear",
};

function MetricEvidence({ metric, data }: { metric: MetricPercentile; data: AnalysisResult }) {
  switch (metric.metric) {
    case "activeTime":
      return <>{metric.playerValue} vs {metric.topAvgValue} for top players</>;
    case "enchants":
      return <>{metric.playerValue} of {metric.topAvgValue} slots</>;
    case "gearMeta":
      return <>{metric.playerValue} of {metric.topAvgValue} slots</>;
    case "consumables": {
      const { flask, food, weaponEnhancement } = data.consumables;
      const { splitsElixirs } = getGameVersion(data.gameVersion);
      return (
        <span className="flex flex-wrap gap-x-3 gap-y-1">
          {[
            { label: splitsElixirs ? "Flask or elixir pair" : "Flask or elixir", value: flask },
            { label: "Food", value: food },
            { label: "Weapon buff", value: weaponEnhancement },
          ]
            .filter(({ value }) => value !== null)
            .map(({ label, value }) => (
              <span key={label} className="inline-flex items-center gap-1">
                <StatusMark value={value} label={label} className="size-3.5" />
                <span aria-hidden>{label}</span>
              </span>
            ))}
        </span>
      );
    }
    default:
      return <>{metric.description}</>;
  }
}

/**
 * ParseForge's own score. It says how closely a raider's prep and play match
 * the top players', which is a different question from their percentile, so it
 * sits apart from it and says so.
 */
function PrepPanel({ data, previous }: { data: AnalysisResult; previous?: AnalysisSnapshot | null }) {
  const { metrics, overallScore, overallGrade } = data.metricPercentiles;
  const gradeColor = (grade: string) => GRADE_COLORS[grade as PerformanceGrade] ?? GRADE_COLORS.D;
  const textColor = (grade: string) => gradeColor(grade).split(" ")[0];

  return (
    <section aria-labelledby="prep-heading" className="surface-card space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <div className="flex items-center gap-1">
          <h3 id="prep-heading" className="text-heading">
            Prep and play
          </h3>
          <Hint label="About this score">
            How closely your prep and casts match the top players&apos;. It&apos;s ParseForge&apos;s own score. Your
            percentile comes from Warcraft Logs.
          </Hint>
        </div>
        <p className="text-sm tabular-nums">
          <span className={cn("font-semibold", textColor(overallGrade))}>{overallGrade}</span>{" "}
          <span className="font-medium">{overallScore}%</span>
          {previous && previous.overallScore > 0 && (
            <> <Delta value={overallScore - previous.overallScore} suffix="%" /></>
          )}
        </p>
      </div>

      <ul className="space-y-3">
        {metrics.map((m) => {
          const before = previous?.metrics.find((p) => p.metric === m.metric);
          return (
            <li key={m.metric} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <div className="flex min-w-0 flex-wrap gap-x-2">
                  <span className="font-medium">{METRIC_LABELS[m.metric] ?? m.label}</span>
                  <span className="text-muted-foreground tabular-nums">
                    <MetricEvidence metric={m} data={data} />
                  </span>
                </div>
                <span className="shrink-0 tabular-nums">
                  <span className={textColor(m.grade)}>{m.grade}</span> {m.percentile}%
                  {before && <> <Delta value={m.percentile - before.percentile} suffix="%" /></>}
                </span>
              </div>
              <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-status-info" style={{ width: `${m.percentile}%` }} />
              </div>
            </li>
          );
        })}
      </ul>

      {data.gear.playerAvgIlvl > 0 && (
        <p className="border-t border-border pt-3 text-sm">
          <span className="text-muted-foreground">Average ilvl</span>{" "}
          <span className="font-medium tabular-nums">{data.gear.playerAvgIlvl}</span>
        </p>
      )}
    </section>
  );
}

function formatForDiscord(data: AnalysisResult, shareUrl?: string): string {
  const metricLabel = data.playerRole === "healer" ? "HPS" : "DPS";
  const dpsVal = data.dps.playerDps.toLocaleString();
  const pct = data.dps.percentile === null ? "Not ranked" : formatOrdinal(data.dps.percentile);
  const flask = data.consumables.flask ? "Yes" : "No";
  const food = data.consumables.food ? "Yes" : "No";
  const { weaponEnhancement } = data.consumables;
  const wepEnh = weaponEnhancement === null ? "" : `Wep Enh: ${weaponEnhancement ? "Yes" : "No"} | `;
  const enchants =
    data.gear.missingEnchants > 0
      ? `${data.gear.missingEnchants} missing`
      : "All";
  const ilvl = data.gear.playerAvgIlvl > 0 ? `${data.gear.playerAvgIlvl}` : "N/A";

  const compLabel =
    data.topPlayersCount > 1
      ? ` vs Avg Top ${data.topPlayersCount}`
      : data.topPlayersCount === 1
        ? ` vs #1 ${data.topPlayerName}`
        : "";

  const scorecard = [
    `**${data.playerName}** — ${data.playerSpec} ${data.playerClass} — ${data.encounterName}${compLabel}`,
    `${metricLabel}: **${dpsVal}** | Percentile: **${pct}** | iLvl: **${ilvl}**`,
    `Flask: ${flask} | Food: ${food} | ${wepEnh}Enchants: ${enchants}`,
  ].join("\n");

  // Add metric scores
  let metricsLine = "";
  if (data.metricPercentiles?.metrics.length > 0) {
    const scores = data.metricPercentiles.metrics
      .map((m) => `${m.label}: ${m.grade}(${m.percentile}%)`)
      .join(" | ");
    metricsLine = `\n**Performance:** ${data.metricPercentiles.overallGrade}(${data.metricPercentiles.overallScore}%) — ${scores}`;
  }

  // Link back to the full interactive analysis so shares drive traffic and
  // Discord unfurls the report's OG scorecard image.
  const linkLine = shareUrl ? `\n\nFull breakdown → ${shareUrl}` : "";

  if (data.suggestions.length === 0) {
    return scorecard + metricsLine + linkLine;
  }

  const priorityMarker: Record<string, string> = {
    high: "!!",
    medium: "!",
    low: "~",
  };

  const lines = data.suggestions.map((s: ImprovementSuggestion) => {
    const marker = priorityMarker[s.priority] ?? "";
    return `${marker} **[${(categoryLabels[s.category] ?? s.category).toUpperCase()}]** ${s.title}\n> ${s.description}${s.estimatedImpact ? `\n> _${s.estimatedImpact}_` : ""}`;
  });

  return `${scorecard}${metricsLine}\n\n**Suggestions**\n${lines.join("\n\n")}${linkLine}`;
}

export default function ComparisonSummary({
  data,
  previousSnapshot: previous,
  kill,
  reportCode,
  fightId,
  sourceId,
  onOpenSection,
}: {
  data: AnalysisResult;
  previousSnapshot?: AnalysisSnapshot | null;
  /** Whether the pull was a kill; null when that isn't known. */
  kill: boolean | null;
  reportCode: string;
  fightId: number | null;
  sourceId: number | null;
  onOpenSection: (section: PlayerSection) => void;
}) {
  const { dps } = data;
  const metric = data.playerRole === "healer" ? "HPS" : "DPS";
  const action = nextAction(data);
  // The first one is the action above.
  const laterFixes = data.suggestions.filter((s) => !isGap(s)).slice(1);

  // The one normalized permalink for this player's parse (D-09), built from
  // explicit props and never the address bar, so no stale param rides along.
  const playerShareUrl = () =>
    fightId !== null && sourceId !== null
      ? buildPlayerShareUrl(window.location.origin, { reportCode, fightId, sourceId })
      : undefined;
  const captureShare = (kind: "player_link" | "discord_text") =>
    posthog.capture("share_action", { kind, report_code: reportCode, fight_id: fightId, tab: "player" });

  return (
    <div className="space-y-5">
      <section aria-label="Result" className="surface-card grid lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]">
        <div className="space-y-4 p-4 sm:p-5">
          <div className="space-y-2">
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-3xl font-semibold tracking-tight tabular-nums">
                {whole(dps.playerDps)}
                <span className="ml-1.5 text-base font-medium tracking-normal text-muted-foreground">{metric}</span>
              </span>
              {dps.percentile !== null && (
                <span className={cn("text-lg font-semibold tabular-nums", percentileColor(dps.percentile))}>
                  {formatOrdinal(dps.percentile)} percentile
                </span>
              )}
            </p>
            {dps.percentile === null && (
              <p className="max-w-measure text-sm text-muted-foreground">{unrankedReason(kill)}</p>
            )}
          </div>

          <Comparison data={data} metric={metric} />

          {data.healer && <HealerFacts healer={data.healer} />}

          {previous && (
            <p className="text-sm text-muted-foreground">
              <Delta value={Math.round(dps.playerDps - previous.dps)} suffix={` ${metric}`} />
              {Math.round(dps.playerDps - previous.dps) === 0 && `Same ${metric}`}
              {previous.percentile !== null && dps.percentile !== null && dps.percentile !== previous.percentile && (
                <>

                  , <Delta value={dps.percentile - previous.percentile} suffix=" percentile points" />
                </>
              )}{" "}
              since your last report on this boss,{" "}
              {new Date(previous.timestamp).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {fightId !== null && sourceId !== null && (
              <CopyButton
                icon={<Link2 aria-hidden />}
                data-protected="share-player"
                getText={() => playerShareUrl() ?? ""}
                onCopied={() => captureShare("player_link")}
              >
                Share my parse
              </CopyButton>
            )}
            <CopyButton
              variant="outline"
              icon={<Copy aria-hidden />}
              data-protected="share-discord"
              getText={() => formatForDiscord(data, playerShareUrl())}
              onCopied={() => {
                posthog.capture("discord_copied", {
                  player_name: data.playerName,
                  player_class: data.playerClass,
                  encounter: data.encounterName,
                  percentile: dps.percentile,
                  overall_grade: data.metricPercentiles?.overallGrade,
                  has_link: !!playerShareUrl(),
                });
                captureShare("discord_text");
              }}
            >
              Copy for Discord
            </CopyButton>
          </div>
        </div>

        <div className="space-y-3 border-t border-border p-4 sm:p-5 lg:border-t-0 lg:border-l">
          <h3 className="text-sm font-medium text-muted-foreground">
            {action ? "Fix this first" : "Nothing to fix in your prep"}
          </h3>
          <div className="space-y-1.5">
            <p className="text-lg leading-snug font-semibold text-balance">
              {action?.title ?? "Look at your casts next"}
            </p>
            {action?.detail !== "" && (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {action?.detail ?? "No missing enchants or consumables on this pull."}
              </p>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={() => onOpenSection(action?.section ?? "casts")}>
            {action?.linkLabel ?? "View casts"}
          </Button>
        </div>
      </section>

      <div className={cn("grid items-start gap-5", laterFixes.length > 0 && "lg:grid-cols-2")}>
        {laterFixes.length > 0 && (
          <section aria-labelledby="fixes-heading" className="surface-card p-4 sm:p-5">
            <h3 id="fixes-heading" className="text-heading">
              Then fix
            </h3>
            <ol className="divide-y divide-border">
              {laterFixes.map((s) => {
                const { title, detail, section, linkLabel } = describeFix(s, data);
                return (
                  <li key={s.title} className="space-y-1 py-3 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="text-sm font-medium">{title}</p>
                      <p className={cn("text-xs font-medium", PRIORITY[s.priority].className)}>
                        {PRIORITY[s.priority].label}
                      </p>
                    </div>
                    {detail && <p className="text-sm leading-relaxed text-muted-foreground">{detail}</p>}
                    <button
                      type="button"
                      onClick={() => onOpenSection(section)}
                      className="link inline-flex min-h-6 items-center text-sm"
                    >
                      {linkLabel}
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
        {data.metricPercentiles.metrics.length > 0 && <PrepPanel data={data} previous={previous} />}
      </div>
    </div>
  );
}
