"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ExternalLink, Link2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import FightSelector from "@/app/components/FightSelector";
import PlayerSelector from "@/app/components/PlayerSelector";
import AnalysisView, { AnalysisLoading } from "@/app/components/AnalysisView";
import RaidOverview, { DEFAULT_ROSTER_SORT, RaidOverviewLoading } from "@/app/components/RaidOverview";
import CLAView, { CLALoading } from "@/app/components/CLAView";
import PlayerQuickGrid from "@/app/components/PlayerQuickGrid";
import ReportUrlForm from "@/app/components/ReportUrlForm";
import CopyButton from "@/app/components/CopyButton";
import DiscordCta from "@/app/components/DiscordCta";
import LoadError from "@/app/components/LoadError";
import LoadingStatus from "@/app/components/LoadingStatus";
import AdSlot from "@/app/components/AdSlot";
import posthog from "posthog-js";
import { useReportMeta, useFightPlayers } from "./hooks/useReportMeta";
import { pushParams, replaceParams, useReportSelection } from "./hooks/useReportUrl";
import { useRaidOverview } from "./hooks/useRaidOverview";
import { usePlayerAnalysis } from "./hooks/usePlayerAnalysis";
import { useCLA } from "./hooks/useCLA";
import { errorMessage, isArchived, isRaiderAbsent } from "@/lib/api-error";
import { classColor } from "@/lib/constants";
import { describePull } from "@/lib/pull-label";
import { defaultFightId, lastFightId, type ReportTab } from "@/lib/report-url";
import type { ReportMeta } from "@/lib/wcl-types";
import { buildReportShareUrl, parseShareRef } from "@/lib/share-links";
import { buildLogsUrl, getGameVersion } from "@/lib/game-versions";

const GUIDES = [
  { href: "/guides/how-to-analyze-wow-classic-logs", label: "How to analyze logs" },
  { href: "/guides/improve-dps-wow-classic", label: "Improve your DPS" },
  { href: "/guides/raid-preparation-checklist", label: "Raid prep checklist" },
];

/** Where the roster was when a raider was opened from it. */
const LOADED: Record<ReportTab, string> = {
  raid: "Raid loaded",
  player: "Result loaded",
  cla: "Audit loaded",
};

interface RosterPlace {
  scrollY: number;
  sourceId: number;
}

export default function AnalyzeClient({
  reportCode,
  initialReport,
}: {
  reportCode: string;
  /** Absent when the server couldn't load it; the browser then finds out why. */
  initialReport?: ReportMeta;
}) {
  const searchParams = useSearchParams();
  const { tab, fight: linkedFight, source } = useReportSelection();
  // The pull the link asked for, before anything below corrects it.
  const [landingFight] = useState(linkedFight);
  const pullFieldId = useId();
  const playerFieldId = useId();

  // ─── Report, pull and raider ──────────────────────────────────────
  const { report, error: reportError, loading: reportLoading, retrying, retry } = useReportMeta(
    reportCode,
    initialReport,
  );

  // A log of nothing but trash loads fine and then has nothing to show.
  const fights = report?.fights;
  const hasBossFights = !!fights && fights.length > 0;
  const fallbackPull = searchParams.get("fight") === "last" ? lastFightId : defaultFightId;
  const fallbackFight = fights ? fallbackPull(fights) : null;
  const isInReport = (id: number | null) => !!fights?.some((f) => f.id === id);

  // Until the report arrives, trust the link: its pull can load alongside.
  const fightId = fights && !isInReport(linkedFight) ? fallbackFight : linkedFight;
  const fight = fights?.find((f) => f.id === fightId) ?? null;
  useEffect(() => {
    if (fights && fightId !== linkedFight) replaceParams({ fight: fightId });
  }, [fights, fightId, linkedFight]);
  const linkedFightMissing =
    hasBossFights && landingFight !== null && !isInReport(landingFight) && fightId === fallbackFight;

  const fightPlayers = useFightPlayers(reportCode, fightId);
  const players = fightPlayers ?? report?.players ?? [];
  const raider = (fightPlayers ?? []).concat(report?.players ?? []).find((p) => p.id === source) ?? null;
  const notInRoster = source !== null && !!fightPlayers && !fightPlayers.some((p) => p.id === source);

  // ─── Results, one per tab ─────────────────────────────────────────
  const raid = useRaidOverview(reportCode, fightId, tab === "raid" || (tab === "player" && source === null));
  const player = usePlayerAnalysis(reportCode, fightId, source, tab === "player" && !notInRoster);
  const raiderAbsent = notInRoster || isRaiderAbsent(player.error);
  const cla = useCLA(reportCode, report, fightId, tab === "cla");
  const active = tab === "raid" ? raid : tab === "cla" ? cla : source === null ? raid : player;

  // Kept here so the roster stays sorted the same way from pull to pull.
  const [rosterSort, setRosterSort] = useState(DEFAULT_ROSTER_SORT);

  // ─── Moving between the roster and a raider ───────────────────────
  const rosterPlace = useRef<RosterPlace | null>(null);
  const focusPlayer = useRef(false);
  const restoreRoster = useRef(false);

  // Opening a raider mounts their heading, so that is when to move to it.
  const playerHeadingRef = useCallback((heading: HTMLHeadingElement | null) => {
    if (!heading || !focusPlayer.current) return;
    focusPlayer.current = false;
    heading.focus({ preventScroll: true });
    // Their bar is sticky, so it can already be in view with the result scrolled
    // past above it. The panel it sits in isn't.
    heading.closest('[role="tabpanel"]')?.scrollIntoView({ block: "start", behavior: "instant" });
  }, []);

  const openTab = useCallback((next: ReportTab, changes: Record<string, number | null> = {}) => {
    posthog.capture("tab_switched", { tab: next });
    pushParams({ tab: next, view: null, ...changes });
  }, []);

  const openPlayer = useCallback(
    (sourceId: number) => {
      rosterPlace.current = tab === "raid" ? { scrollY: window.scrollY, sourceId } : null;
      focusPlayer.current = true;
      openTab("player", { source: sourceId });
    },
    [openTab, tab],
  );

  const backToRoster = () => {
    // Coming from a link rather than the roster, there is no place to go back
    // to, but there is still a row to land on.
    rosterPlace.current ??= source === null ? null : { scrollY: 0, sourceId: source };
    restoreRoster.current = true;
    openTab("raid", { source: null });
  };

  useEffect(() => {
    const onPopState = () => {
      restoreRoster.current = true;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useLayoutEffect(() => {
    if (tab === "raid" && restoreRoster.current && rosterPlace.current) {
      // Not loaded yet: this runs again when it is.
      if (!raid.data && raid.loading) return;
      const { scrollY, sourceId } = rosterPlace.current;
      window.scrollTo({ top: scrollY, behavior: "instant" });
      const row = document.querySelector<HTMLElement>(`[data-raider="${sourceId}"]`);
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: "nearest" });
      rosterPlace.current = null;
    }
    restoreRoster.current = false;
  }, [tab, source, raid.data, raid.loading]);

  // A failed load is most often a private log. It used to be a silent drop-off.
  useEffect(() => {
    if (reportError) {
      posthog.capture("report_load_failed", {
        report_code: reportCode,
        error: errorMessage(reportError),
      });
    }
  }, [reportError, reportCode]);

  // Inbound attribution (D-16): one `share_landing` for a recognised `ref`,
  // then `ref` leaves the address bar, so it can't ride along into the next
  // link the visitor copies. The ref guard keeps it to once per mount.
  const refCaptureRan = useRef(false);
  useEffect(() => {
    if (refCaptureRan.current) return;
    refCaptureRan.current = true;

    const rawRef = searchParams.get("ref");
    if (rawRef === null) return;

    const resolvedRef = parseShareRef(rawRef);
    if (resolvedRef !== null) {
      posthog.capture("share_landing", { ref: resolvedRef, report_code: reportCode });
    }
    replaceParams({ ref: null });
    // Intentionally runs once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // An archived log still lists its pulls, so this first shows up on a tab.
  const newerLogForm = isArchived(active.error) && (
    <div className="border-t border-border pt-5">
      <ReportUrlForm destination={tab === "cla" ? "audit" : "report"} compact />
    </div>
  );

  const pullText = fight && fights ? `${fight.name} · ${describePull(fights, fight)}` : null;

  return (
    <main className="space-y-4 py-4 sm:space-y-5 sm:py-6">
      <header className="space-y-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h1 className="min-w-0 flex-1 basis-44 text-xl leading-tight font-semibold tracking-tight break-words sm:text-2xl">
            {report ? report.title : reportLoading ? <Skeleton className="h-7 w-64 max-w-full" /> : "Report not loaded"}
          </h1>
          {report && (
            <CopyButton
              variant="outline"
              icon={<Link2 aria-hidden />}
              data-protected="share-header"
              getText={() => buildReportShareUrl(window.location.origin, { reportCode, fightId })}
              onCopied={(url) => {
                posthog.capture("share_link_copied", { report_code: reportCode, url });
                posthog.capture("share_action", {
                  kind: "report_link",
                  report_code: reportCode,
                  fight_id: fightId,
                  tab,
                });
              }}
            >
              Share report
            </CopyButton>
          )}
        </div>
        {report ? (
          // One line whatever the font, or the page jumps when the font arrives.
          <p className="flex gap-x-1 text-sm text-muted-foreground">
            <span className="truncate">
              {getGameVersion(report.gameVersion).label} &middot; {report.zone} &middot; by {report.owner}
            </span>
            <span aria-hidden>&middot;</span>
            <a
              href={buildLogsUrl(report.gameVersion, reportCode)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 underline underline-offset-2 hover:text-foreground"
            >
              Warcraft Logs
              <ExternalLink aria-hidden className="size-3" />
            </a>
          </p>
        ) : reportLoading ? (
          <Skeleton className="h-5 w-48" />
        ) : (
          <p className="font-mono text-sm text-muted-foreground">{reportCode}</p>
        )}
      </header>

      {!!reportError && (
        <LoadError
          error={reportError}
          onRetry={retry}
          retrying={retrying}
          logUrl={`https://www.warcraftlogs.com/reports/${reportCode}`}
        >
          <div className="border-t border-border pt-5">
            <ReportUrlForm
              initialUrl={`https://www.warcraftlogs.com/reports/${reportCode}`}
              destination={tab === "cla" ? "audit" : "report"}
              failed={{ code: reportCode, retry }}
              compact
            />
          </div>
        </LoadError>
      )}

      {report && !hasBossFights && (
        <div className="surface-card max-w-2xl space-y-5 p-4 sm:p-5">
          <div className="space-y-1">
            <h2 className="text-heading">No boss pulls in this log</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Try a log with at least one boss in it.
            </p>
          </div>
          <ReportUrlForm compact />
        </div>
      )}

      {(hasBossFights || reportLoading) && (
        <Tabs
          value={tab}
          onValueChange={(next) => openTab(next as ReportTab)}
          // Arrow keys move between tabs and Enter opens one, so passing over
          // a tab doesn't load it.
          activationMode="manual"
          className="gap-4 sm:gap-5"
        >
          <TabsList aria-label="Report">
            <TabsTrigger value="raid">Raid</TabsTrigger>
            <TabsTrigger value="player">Player</TabsTrigger>
            <TabsTrigger value="cla">Buff &amp; gear audit</TabsTrigger>
          </TabsList>

          {hasBossFights ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-0 flex-1 basis-60 space-y-1.5 sm:max-w-md">
                  <label htmlFor={pullFieldId} className="block text-sm font-medium">
                    Pull
                  </label>
                  <FightSelector
                    id={pullFieldId}
                    fights={report!.fights}
                    selectedFightId={fightId}
                    onSelect={(id) => {
                      cla.showPull();
                      pushParams({ fight: id, view: null });
                      const picked = report!.fights.find((f) => f.id === id);
                      posthog.capture("fight_selected", {
                        report_code: reportCode,
                        fight_id: id,
                        fight_name: picked?.name,
                      });
                    }}
                    allKills={
                      tab === "cla" && cla.killCount > 1
                        ? {
                            label: `${cla.killCount < cla.totalKills ? `First ${cla.killCount}` : cla.killCount === 2 ? "Both" : `All ${cla.killCount}`} boss kills, averaged`,
                            selected: cla.showingKills,
                            onSelect: cla.showAllKills,
                          }
                        : undefined
                    }
                  />
                </div>

                {tab === "player" && (
                  <div className="order-last w-full min-w-0 space-y-1.5 sm:order-none sm:w-auto sm:flex-1 sm:basis-48 sm:max-w-xs">
                    <label htmlFor={playerFieldId} className="block text-sm font-medium">
                      Raider
                    </label>
                    <PlayerSelector
                      id={playerFieldId}
                      players={players}
                      selectedSourceId={source}
                      onSelect={(id) => {
                        pushParams({ source: id, tab: "player", view: null });
                        const picked = players.find((p) => p.id === id);
                        posthog.capture("player_selected", {
                          report_code: reportCode,
                          player_name: picked?.name,
                          player_class: picked?.type,
                        });
                      }}
                    />
                  </div>
                )}

                {/* Every tab loads by itself; this only asks again. */}
                <Button
                  variant="outline"
                  // Disabling it while it loads would drop the keyboard's place.
                  onClick={active.loading ? undefined : active.run}
                  aria-disabled={active.loading || undefined}
                  disabled={raiderAbsent}
                  title="Load this again"
                  className="h-11 w-11 px-0 has-[>svg]:px-0 sm:h-10 sm:w-auto sm:px-3 sm:has-[>svg]:px-3"
                >
                  <RefreshCw aria-hidden className={active.loading ? "animate-spin" : undefined} />
                  <span className="sr-only sm:not-sr-only">{active.loading ? "Loading" : "Refresh"}</span>
                </Button>
              </div>
              {linkedFightMissing && (
                <p role="status" className="text-sm text-muted-foreground">
                  That link&apos;s pull isn&apos;t in this log. Showing the first {fight?.kill ? "kill" : "pull"} instead.
                </p>
              )}
            </div>
          ) : (
            <Skeleton className="h-17 w-full sm:max-w-md" />
          )}

          {/* One reserved ad box for all three tabs. It shows as soon as the
              page does, so it never pushes the tab body down later (D-02, D-06). */}
          {report && <AdSlot id="analyze-mid" />}

          {/* Always there, because a live region added along with its text often
              isn't read out. */}
          <p role="status" className="sr-only">
            {active.data && !active.loading ? `${LOADED[tab]}${pullText ? `: ${pullText}` : ""}.` : ""}
          </p>

          {/* Stays mounted once opened, so its sort and scroll position are
              still there when someone comes back from a raider. */}
          <TabsContent value="raid" forceMount className="data-[state=inactive]:hidden">
            {raid.error && !raid.loading ? (
              <LoadError error={raid.error} onRetry={raid.run}>{newerLogForm}</LoadError>
            ) : raid.data ? (
              <RaidOverview
                data={raid.data}
                sort={rosterSort}
                onSort={setRosterSort}
                onPlayerClick={openPlayer}
                reportCode={reportCode}
                fight={fight}
                openAwards={searchParams.get("view") === "awards"}
              />
            ) : (
              raid.loading && (
                <RaidOverviewLoading>
                  <LoadingStatus>{`Loading the raid${pullText ? `: ${pullText}` : ""}.`}</LoadingStatus>
                </RaidOverviewLoading>
              )
            )}
          </TabsContent>

          {/* The page's scroll padding leaves room for the pinned bar, which this
              panel brings with it. */}
          <TabsContent
            value="player"
            className="scroll-mt-[calc(var(--pinned-height)*-1-1rem)] space-y-5"
          >
            {source === null ? (
              raid.error && !raid.loading ? (
                <LoadError error={raid.error} onRetry={raid.run}>{newerLogForm}</LoadError>
              ) : raid.data ? (
                <PlayerQuickGrid players={raid.data.players} gameVersion={raid.data.gameVersion} onPlayerClick={openPlayer} />
              ) : (
                <LoadingStatus>Loading the roster.</LoadingStatus>
              )
            ) : (
              <>
                <div
                  data-pinned
                  className="sticky top-(--header-height) z-40 -mx-4 flex h-11 items-center gap-2 border-b border-border bg-background px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0"
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={backToRoster}
                    className="-ml-2 shrink-0 px-2 text-muted-foreground"
                  >
                    <ArrowLeft aria-hidden />
                    <span className="sr-only sm:not-sr-only">Back to roster</span>
                  </Button>
                  <h2
                    ref={playerHeadingRef}
                    tabIndex={-1}
                    className="max-w-[60%] shrink-0 truncate rounded-sm text-base font-semibold"
                    style={{ color: raider ? classColor(raider.type) : undefined }}
                  >
                    {raider?.name ?? "Raider"}
                  </h2>
                  {pullText && (
                    <p className="min-w-0 truncate text-sm text-muted-foreground">{pullText}</p>
                  )}
                </div>

                {raiderAbsent ? (
                  <div className="space-y-1">
                    <p className="text-heading">{raider?.name ?? "This raider"} wasn&apos;t in this pull</p>
                    <p className="text-sm text-muted-foreground">Pick another pull or another raider above.</p>
                  </div>
                ) : player.error && !player.loading ? (
                  <LoadError error={player.error} onRetry={player.run}>{newerLogForm}</LoadError>
                ) : player.data ? (
                  <AnalysisView
                    key={`${fightId}:${source}`}
                    data={player.data.result}
                    previousSnapshot={player.data.previous}
                    kill={fight?.kill ?? null}
                    reportCode={reportCode}
                    fightId={fightId}
                    sourceId={source}
                  />
                ) : (
                  <AnalysisLoading>
                    <LoadingStatus>
                      {`Comparing ${raider?.name ?? "this raider"} with the top-ranked players.`}
                    </LoadingStatus>
                  </AnalysisLoading>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="cla">
            {cla.error && !cla.loading ? (
              <LoadError error={cla.error} onRetry={cla.run}>{newerLogForm}</LoadError>
            ) : cla.data ? (
              <CLAView
                data={cla.data}
                fightId={cla.showingKills ? "all" : fightId}
                pullText={pullText}
                killCount={cla.killCount}
                totalKills={cla.totalKills}
                onShowAllKills={cla.showAllKills}
                onShowPull={cla.showPull}
              />
            ) : (
              <CLALoading>
                <LoadingStatus>
                  {cla.showingKills
                    ? `Checking buffs and gear on ${cla.killCount} boss kills.`
                    : `Checking buffs and gear${pullText ? `: ${pullText}` : ""}.`}
                </LoadingStatus>
              </CLALoading>
            )}
          </TabsContent>
        </Tabs>
      )}

      {hasBossFights && (
        <div className="border-t border-border pt-4">
          {/* A tab that didn't load already says where to ask. */}
          {!(active.error && !active.loading) && <DiscordCta placement="report" />}
          <nav aria-label="Guides" className="flex flex-wrap gap-x-5 text-sm">
            {GUIDES.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="inline-flex min-h-11 items-center text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      )}

      {/* Last child of <main>, so nothing below it can move when it collapses
          or when it arrives after the report does. Only under a report with
          boss pulls: AdSense doesn't allow ads on error, loading or empty
          screens, and a site that shows them fails its review. */}
      {hasBossFights && <AdSlot id="analyze-end" />}
    </main>
  );
}
