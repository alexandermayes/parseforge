"use client";

import { Copy, Link2 } from "lucide-react";
import posthog from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import type { AnalysisSnapshot } from "@/lib/analysis-history";
import { percentileColor, type PerformanceGrade } from "@/lib/constants";
import { nextAction, type PlayerSection } from "@/lib/next-action";
import { buildPlayerShareUrl } from "@/lib/share-links";
import { cn, formatOrdinal, spacedName } from "@/lib/utils";
import type { AnalysisResult, ImprovementSuggestion } from "@/lib/wcl-types";
import ComparisonBar from "./ComparisonBar";
import CopyButton from "./CopyButton";
import Delta from "./Delta";
import GameSlot from "./GameSlot";
import GradeStamp from "./GradeStamp";
import Hint from "./Hint";
import RollingStat from "./RollingStat";

const categoryLabels: Record<string, string> = {
  dps: "DPS",
  hps: "HPS",
  gear: "Gear",
  consumables: "Consumables",
  casts: "Casts",
  healing: "Healing",
};

const whole = (n: number) => Math.round(n).toLocaleString("en-US");

function unrankedReason(kill: boolean | null): string {
  if (kill === false) return "No percentile: wipes aren\u2019t ranked.";
  return "No percentile yet. Warcraft Logs ranks kills on public logs, and a new one can take a few minutes.";
}

/** Where the number stands: the percentile, then the gap to the median as two bars. */
function Standing({ data, metric, kill }: { data: AnalysisResult; metric: string; kill: boolean | null }) {
  const { dps, playerSpec, playerClass, encounterName } = data;
  const who = `${spacedName(playerSpec)} ${spacedName(playerClass)}`;
  const gap = dps.gapToMedian;
  const ranked = dps.sampleSize > 0;
  const max = Math.max(dps.playerDps, dps.medianDps, 1);

  return (
    <div className="space-y-4">
      <p className="max-w-measure text-lg">
        {dps.percentile === null ? (
          <span className="text-base text-stage-muted">{unrankedReason(kill)} </span>
        ) : (
          <span className={cn("font-medium", percentileColor(dps.percentile))}>
            {formatOrdinal(dps.percentile)} percentile.{" "}
          </span>
        )}
        {ranked ? (
          <span className="text-stage-muted">
            {gap === 0
              ? `Level with the median of the top ${dps.sampleSize}.`
              : `${Math.abs(gap)}% ${gap > 0 ? "below" : "above"} the median of the top ${dps.sampleSize}.`}{" "}
            <Hint label="About this median">
              The middle of the top {dps.sampleSize} ranked {who} parses on {encounterName}.
            </Hint>
          </span>
        ) : (
          <span className="text-base text-stage-muted">
            No ranked {who} parses on {encounterName} to compare with yet.
          </span>
        )}
      </p>
      {ranked && (
        <dl className="max-w-xl space-y-2.5 text-sm">
          {[
            { label: "You", value: dps.playerDps, kind: "you" as const },
            { label: "Median", value: dps.medianDps, kind: "them" as const },
          ].map(({ label, value, kind }, i) => (
            <div key={label} className="grid grid-cols-[3.5rem_minmax(0,1fr)_6rem] items-center gap-2">
              <dt className="text-stage-muted">{label}</dt>
              <dd className="order-last text-right font-medium tabular-nums">
                {whole(value)} <span className="font-normal text-stage-muted">{metric}</span>
              </dd>
              <dd aria-hidden>
                <ComparisonBar kind={kind} percent={(value / max) * 100} strike={i} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function HealerFacts({ healer }: { healer: NonNullable<AnalysisResult["healer"]> }) {
  if (!healer.hasHealing) {
    return <p className="text-sm text-stage-muted">This log has no healing from you on this pull.</p>;
  }
  const facts = [
    { label: "Overheal", you: healer.overhealPercent, top: healer.topOverhealPercent },
    { label: "Time spent healing", you: healer.activityPercent, top: healer.topActivityPercent },
  ];
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      {facts.map(({ label, you, top }) => (
        <div key={label} className="flex gap-1.5">
          <dt className="text-stage-muted">{label}</dt>
          <dd className="tabular-nums">
            <span className="font-medium">{you}%</span>
            {healer.topSampleCount > 0 && <span className="text-stage-muted"> (top healers {top}%)</span>}
          </dd>
        </div>
      ))}
    </dl>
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
  const enchants = data.gear.missingEnchants > 0 ? `${data.gear.missingEnchants} missing` : "All";
  const ilvl = data.gear.playerAvgIlvl > 0 ? `${data.gear.playerAvgIlvl}` : "N/A";

  const compLabel =
    data.topPlayersCount > 1
      ? ` vs Avg Top ${data.topPlayersCount}`
      : data.topPlayersCount === 1
        ? ` vs #1 ${data.topPlayerName}`
        : "";

  const scorecard = [
    `**${data.playerName}**, ${data.playerSpec} ${data.playerClass} on ${data.encounterName}${compLabel}`,
    `${metricLabel}: **${dpsVal}** | Percentile: **${pct}** | iLvl: **${ilvl}**`,
    `Flask: ${flask} | Food: ${food} | ${wepEnh}Enchants: ${enchants}`,
  ].join("\n");

  // Add metric scores
  let metricsLine = "";
  if (data.metricPercentiles?.metrics.length > 0) {
    const scores = data.metricPercentiles.metrics.map((m) => `${m.label}: ${m.grade}(${m.percentile}%)`).join(" | ");
    metricsLine = `\n**Performance:** ${data.metricPercentiles.overallGrade}(${data.metricPercentiles.overallScore}%) | ${scores}`;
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

/**
 * The result on its raider's stage: the number and its grade, where that stands,
 * the one thing to fix, and the two ways to share it.
 */
export default function ComparisonSummary({
  data,
  previousNumber,
  previousSnapshot: previous,
  kill,
  reportCode,
  fightId,
  sourceId,
  onOpenSection,
}: {
  data: AnalysisResult;
  /** The number this one replaces on screen, which it rolls from. */
  previousNumber: number | null;
  previousSnapshot?: AnalysisSnapshot | null;
  /** Whether the pull was a kill; null when that isn't known. */
  kill: boolean | null;
  reportCode: string;
  fightId: number | null;
  sourceId: number | null;
  onOpenSection: (section: PlayerSection) => void;
}) {
  const { dps } = data;
  const { metrics, overallScore, overallGrade } = data.metricPercentiles;
  const metric = data.playerRole === "healer" ? "HPS" : "DPS";
  const action = nextAction(data);
  const change = previous ? Math.round(dps.playerDps - previous.dps) : 0;

  // The one normalized permalink for this player's parse (D-09), built from
  // explicit props and never the address bar, so no stale param rides along.
  const playerShareUrl = () =>
    fightId !== null && sourceId !== null
      ? buildPlayerShareUrl(window.location.origin, { reportCode, fightId, sourceId })
      : undefined;
  const captureShare = (kind: "player_link" | "discord_text") =>
    posthog.capture("share_action", { kind, report_code: reportCode, fight_id: fightId, tab: "player" });

  return (
    <>
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-6 sm:gap-x-10">
            <RollingStat value={dps.playerDps} from={previousNumber} unit={metric} className="[--stat-max:10.5rem]" />
            {metrics.length > 0 && (
              <div className="flex flex-col items-center gap-3 max-sm:w-min">
                <GradeStamp grade={overallGrade as PerformanceGrade} size="lg" />
                <p className="text-center text-sm text-stage-muted">
                  Prep and play: <span className="tabular-nums">{overallScore}%</span>{" "}
                  <Hint label="About this score">
                    How closely your prep and casts match the top players&apos;. It&apos;s ParseForge&apos;s own score.
                    Your percentile comes from Warcraft Logs.
                  </Hint>
                </p>
              </div>
            )}
          </div>

          <Standing data={data} metric={metric} kill={kill} />

          {data.healer && <HealerFacts healer={data.healer} />}
        </div>

        <div className="flex flex-col items-start gap-4 border-border max-lg:border-t max-lg:pt-8 lg:justify-center lg:border-l lg:pl-10">
          <div className="flex items-center gap-3">
            <GameSlot icon={action?.icon ?? "ability_rogue_sprint"} lit />
            <h3 className="font-semibold text-primary">{action ? "Fix this first" : "Nothing to fix in your prep"}</h3>
          </div>
          <p className="text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl sm:leading-tight">
            {action?.title ?? "Look at your casts next"}
          </p>
          {action?.detail && <p className="leading-relaxed text-stage-muted">{action.detail}</p>}
          <Button variant="outline" onClick={() => onOpenSection(action?.section ?? "casts")}>
            {action?.linkLabel ?? "View casts"}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-border pt-6">
        <div className="flex flex-wrap items-center gap-2">
          {fightId !== null && sourceId !== null && (
            <CopyButton
              size="default"
              icon={<Link2 aria-hidden />}
              data-protected="share-player"
              getText={() => playerShareUrl() ?? ""}
              onCopied={() => captureShare("player_link")}
            >
              Share my parse
            </CopyButton>
          )}
          <CopyButton
            size="default"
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
        {previous && (
          <p className="text-sm text-stage-muted">
            <Delta value={change} suffix={` ${metric}`} />
            {change === 0 && `Same ${metric}`}
            {previous.percentile !== null && dps.percentile !== null && dps.percentile !== previous.percentile && (
              <>
                , <Delta value={dps.percentile - previous.percentile} suffix=" percentile points" />
              </>
            )}{" "}
            since {new Date(previous.timestamp).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
          </p>
        )}
      </div>
    </>
  );
}
