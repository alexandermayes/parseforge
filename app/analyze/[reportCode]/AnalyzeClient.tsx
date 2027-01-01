"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ExternalLink, Link2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import FightSelector from "@/app/components/FightSelector";
import PlayerSelector from "@/app/components/PlayerSelector";
import AnalysisView from "@/app/components/AnalysisView";
import RaidOverview, { DEFAULT_ROSTER_SORT } from "@/app/components/RaidOverview";
import BentoPanel from "@/app/components/BentoPanel";
import CLAView from "@/app/components/CLAView";
import PlayerQuickGrid from "@/app/components/PlayerQuickGrid";
import ReportUrlForm from "@/app/components/ReportUrlForm";
import CopyButton from "@/app/components/CopyButton";
import DiscordCta from "@/app/components/DiscordCta";
import LoadError from "@/app/components/LoadError";
import ForgeLoading from "@/app/components/ForgeLoading";
import LinkPending from "@/app/components/LinkPending";
import { PickerLoading, RaidLoading, ScreenLoading } from "@/app/components/ReportLoading";
import { PlayerStageLoading } from "@/app/components/Skeletons";
import AdSlot from "@/app/components/AdSlot";
import posthog from "@/lib/analytics";
import { useHeldHeight } from "./hooks/useHeldHeight";
import { useReportMeta, useFightPlayers } from "./hooks/useReportMeta";
import { pushParams, replaceParams, useReportSelection } from "./hooks/useReportUrl";
import { useRaidOverview } from "./hooks/useRaidOverview";
import { useRaidPrep } from "./hooks/useRaidPrep";
import { usePlayerAnalysis } from "./hooks/usePlayerAnalysis";
import { useCLA } from "./hooks/useCLA";
import { errorMessage, isArchived, isRaiderAbsent } from "@/lib/api-error";
import { LOADING_NOTES } from "@/lib/loading-notes";
import { describePull } from "@/lib/pull-label";
import { defaultFightId, lastFightId, type ReportTab } from "@/lib/report-url";
import type { ReportMeta } from "@/lib/wcl-types";
import { buildReportShareUrl, parseShareRef } from "@/lib/share-links";
import { buildLogsUrl, getGameVersion } from "@/lib/game-versions";
import { nextReportAdsShown, type ReportTabShowing } from "@/lib/ads";

const GUIDES = [
  { href: "/guides/how-to-analyze-wow-classic-logs", label: "How to analyze logs" },
  { href: "/guides/improve-dps-wow-classic", label: "Improve your DPS" },
  { href: "/guides/raid-preparation-checklist", label: "Raid prep checklist" },
];

/** Said out loud when a tab's result arrives. */
const LOADED: Record<ReportTab, string> = {
  raid: "Raid loaded",
  player: "Result loaded",
  cla: "Audit loaded",
};

/** Where the roster was when a raider was opened from it. */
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
  const [landingTab] = useState(tab);
  // The pull the link asked for, before anything below corrects it.
  const [landingFight] = useState(linkedFight);

  // ─── Report, pull and raider ──────────────────────────────────────
  const {
    report,
    error: reportError,
    loading: reportLoading,
    retrying,
    retry,
  } = useReportMeta(reportCode, initialReport);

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
  // Places to keep for the raid while it loads. A report can hold more names than one pull did.
  const raidSize = Math.min(report?.players?.length || 10, 25);
  const raider = (fightPlayers ?? []).concat(report?.players ?? []).find((p) => p.id === source) ?? null;
  const notInRoster = source !== null && !!fightPlayers && !fightPlayers.some((p) => p.id === source);

  // ─── Results, one per tab ─────────────────────────────────────────
  const raid = useRaidOverview(reportCode, fightId, tab === "raid" || (tab === "player" && source === null));
  const prep = useRaidPrep(reportCode, report, tab === "raid");
  const player = usePlayerAnalysis(reportCode, fightId, source, tab === "player" && !notInRoster);
  const raiderAbsent = notInRoster || isRaiderAbsent(player.error);
  const cla = useCLA(reportCode, report, fightId, tab === "cla");
  const active = tab === "raid" ? raid : tab === "cla" ? cla : source === null ? raid : player;

  // Both report ads (analyze-mid and analyze-end) wait for a result: before one
  // the tab body can be one line tall, which would put analyze-mid straight
  // under the pickers. They stay while later pulls load, so they aren't asked
  // for again on every pull, and go while the tab shows an error or an empty
  // pull, where AdSense allows no ads (see nextReportAdsShown).
  const tabShowing: ReportTabShowing =
    (!!active.error && !active.loading) || (tab === "player" && source !== null && raiderAbsent)
      ? "nothing"
      : active.data
        ? active === raid && raid.data?.players.length === 0
          ? "nothing"
          : "result"
        : "loading";
  const [reportAds, setReportAds] = useState(false);
  const reportAdsNext = nextReportAdsShown(reportAds, tabShowing);
  if (reportAdsNext !== reportAds) setReportAds(reportAdsNext);

  // The tabs keep their height from one result to the next.
  const tabsRef = useHeldHeight<HTMLDivElement>(tabShowing === "loading");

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
    <main className="space-y-3 py-4 sm:space-y-4 sm:py-5">
      {/* Names, colours and explains the items and spells a raider and the audit list. The
          raid lists none, so there it waits until the page is done. */}
      <Script
        src="https://wow.zamimg.com/js/tooltips.js"
        strategy={landingTab === "raid" ? "lazyOnload" : "afterInteractive"}
      />
      <header className="space-y-1">
        {/* As tall as its buttons before they are there. */}
        <div className="flex min-h-9 flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h1 className="min-w-0 flex-1 basis-36 text-xl leading-tight font-semibold tracking-tight break-words sm:text-2xl">
            {report ? report.title : reportLoading ? <Skeleton className="h-7 w-64 max-w-full" /> : "Report not loaded"}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            {hasBossFights && (
              // Every tab loads by itself; this only asks again.
              <Button
                variant="outline"
                size="icon"
                // Disabling it while it loads would drop the keyboard's place.
                onClick={active.loading ? undefined : active.run}
                aria-disabled={active.loading || undefined}
                disabled={raiderAbsent}
                aria-label={active.loading ? "Loading" : "Refresh"}
                title="Load this again"
              >
                <RefreshCw aria-hidden className={active.loading ? "animate-spin" : undefined} />
              </Button>
            )}
            {report && (
              <CopyButton
                size="default"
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
                <span>
                  Share<span className="max-sm:sr-only"> report</span>
                </span>
              </CopyButton>
            )}
          </div>
        </div>
        {report ? (
          // One line whatever the font, or the page jumps when the font arrives.
          <p className="flex gap-x-1 text-sm text-muted-foreground">
            <span className="truncate">
              {getGameVersion(report.gameVersion).label} &middot; {report.zone} &middot; by {report.owner}
            </span>
            {/* An anonymous log hides who raided, so it doesn't say whose guild it was either. */}
            {report.guild && !reportCode.startsWith("a:") && (
              <>
                <span aria-hidden>&middot;</span>
                <Link
                  href={report.guild.path}
                  prefetch={false}
                  onClick={() => posthog.capture("guild_link_clicked", { place: "report_header", report_code: reportCode })}
                  className="max-w-[40%] min-w-0 truncate underline underline-offset-2 hover:text-foreground"
                >
                  {report.guild.name}
                  <LinkPending />
                </Link>
              </>
            )}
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
        <BentoPanel title="No boss pulls in this log" className="max-w-2xl">
          <div className="space-y-5">
            <p className="text-muted-foreground">Try a log with at least one boss in it.</p>
            <ReportUrlForm compact />
          </div>
        </BentoPanel>
      )}

      {(hasBossFights || reportLoading) && (
        <Tabs
          value={tab}
          onValueChange={(next) => openTab(next as ReportTab)}
          // Arrow keys move between tabs and Enter opens one, so passing over
          // a tab doesn't load it.
          activationMode="manual"
          ref={tabsRef}
          // As tall as the window while it loads and once it has a result, so the
          // links under it are never in view and then pushed out of it, or the
          // other way round. An error or an empty pull is as short as it is.
          className={tabShowing === "nothing" ? "gap-4 sm:gap-5" : "min-h-svh gap-4 sm:gap-5"}
        >
          {/* The report's own bar. It stays put while the page scrolls: the tabs
              and the pickers on a wide screen, and only the pickers on a phone. */}
          <div
            data-pinned
            className="max-lg:contents lg:sticky lg:top-(--header-height) lg:z-40 lg:flex lg:h-15 lg:items-stretch lg:justify-between lg:gap-8 lg:border-b lg:border-border lg:bg-background"
          >
            <TabsList aria-label="Report" className="shrink-0 lg:border-b-0 lg:[&>button]:h-full!">
              <TabsTrigger value="raid">Raid</TabsTrigger>
              <TabsTrigger value="player">Player</TabsTrigger>
              <TabsTrigger value="cla">Buff &amp; gear audit</TabsTrigger>
            </TabsList>

            <div className="flex min-w-0 items-center gap-2 max-lg:sticky max-lg:top-(--header-height) max-lg:z-40 max-lg:-mx-4 max-lg:-mt-3 max-lg:h-15 max-lg:border-b max-lg:border-border max-lg:bg-background max-lg:px-4 max-lg:sm:-mx-6 max-lg:sm:px-6 lg:w-full lg:max-w-3xl lg:justify-end">
              {hasBossFights ? (
                <>
                  {tab === "player" && source !== null && (
                    <Button variant="ghost" onClick={backToRoster} className="shrink-0 px-3 max-sm:-ml-2">
                      <ArrowLeft aria-hidden />
                      <span className="max-sm:sr-only">Roster</span>
                    </Button>
                  )}
                  {tab === "player" && (
                    <div className="min-w-0 flex-1 lg:max-w-64">
                      <PlayerSelector
                        label="Raider"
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
                  <div className="min-w-0 flex-1 lg:max-w-100">
                    <FightSelector
                      label="Pull"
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
                </>
              ) : (
                <Skeleton className="h-11 w-full lg:max-w-sm" />
              )}
            </div>
          </div>

          {linkedFightMissing && (
            <p role="status" className="text-sm text-muted-foreground">
              That link&apos;s pull isn&apos;t in this log. Showing the first {fight?.kill ? "kill" : "pull"} instead.
            </p>
          )}

          {/* Always there, because a live region added along with its text often
              isn't read out. */}
          <p role="status" className="sr-only">
            {active.data && !active.loading ? `${LOADED[tab]}${pullText ? `: ${pullText}` : ""}.` : ""}
          </p>

          {/* Stays mounted once opened, so its sort and scroll position are
              still there when someone comes back from a raider. */}
          <TabsContent value="raid" forceMount className="data-[state=inactive]:hidden">
            {raid.error && !raid.loading ? (
              <LoadError error={raid.error} onRetry={raid.run}>
                {newerLogForm}
              </LoadError>
            ) : raid.data ? (
              <RaidOverview
                data={raid.data}
                sort={rosterSort}
                onSort={setRosterSort}
                onPlayerClick={openPlayer}
                reportCode={reportCode}
                fight={fight}
                prep={prep}
                openAwards={searchParams.get("view") === "awards"}
              />
            ) : (
              // Until the report is here there is no pull to load.
              (raid.loading || reportLoading) &&
              (fight ? (
                <RaidLoading fight={fight} raiders={fightPlayers} size={raidSize}>
                  <ForgeLoading key={fight.id} notes={LOADING_NOTES.raid}>
                    Loading the raid.
                  </ForgeLoading>
                </RaidLoading>
              ) : (
                <ScreenLoading screen="raid" />
              ))
            )}
          </TabsContent>

          <TabsContent value="player">
            {source === null ? (
              raid.error && !raid.loading ? (
                <LoadError error={raid.error} onRetry={raid.run}>
                  {newerLogForm}
                </LoadError>
              ) : raid.data ? (
                <PlayerQuickGrid
                  players={raid.data.players}
                  gameVersion={raid.data.gameVersion}
                  onPlayerClick={openPlayer}
                />
              ) : (
                <PickerLoading raiders={fightPlayers} size={raidSize}>
                  <ForgeLoading key={fightId} notes={LOADING_NOTES.roster}>
                    Loading the roster.
                  </ForgeLoading>
                </PickerLoading>
              )
            ) : player.error && !player.loading && !raiderAbsent ? (
              <LoadError error={player.error} onRetry={player.run}>
                {newerLogForm}
              </LoadError>
            ) : (
              <AnalysisView
                raider={raider}
                fight={fight}
                headingRef={playerHeadingRef}
                data={raiderAbsent ? null : (player.data?.result ?? null)}
                previousSnapshot={player.data?.previous}
                reportCode={reportCode}
                fightId={fightId}
                sourceId={source}
                loading={!raiderAbsent}
              >
                {raiderAbsent ? (
                  <div className="space-y-1 pb-4">
                    <p className="text-heading-lg">{raider?.name ?? "This raider"} wasn&apos;t in this pull</p>
                    <p className="text-stage-muted">Pick another pull or another raider above.</p>
                  </div>
                ) : (
                  // Laid out as a result, so nothing jumps when one arrives.
                  <PlayerStageLoading>
                    <ForgeLoading key={`${fightId}:${source}`} notes={LOADING_NOTES.player}>
                      {`Comparing ${raider?.name ?? "this raider"} with the top-ranked players.`}
                    </ForgeLoading>
                  </PlayerStageLoading>
                )}
              </AnalysisView>
            )}
          </TabsContent>

          <TabsContent value="cla">
            {cla.error && !cla.loading ? (
              <LoadError error={cla.error} onRetry={cla.run}>
                {newerLogForm}
              </LoadError>
            ) : (
              <CLAView
                data={cla.data ?? null}
                fight={fight}
                raiders={fightPlayers}
                raidSize={raidSize}
                showingKills={cla.showingKills}
                killCount={cla.killCount}
                totalKills={cla.totalKills}
                onShowAllKills={cla.showAllKills}
                onShowPull={cla.showPull}
              />
            )}
          </TabsContent>

          {/* One ad box for all three tabs, after the tab body: nothing sits
              between the pickers and the answer, and when the box closes only
              the Discord invite and guide links below it move. It can't go
              right under each tab's first block without being mounted again,
              and asking for another ad, on every tab, pull and raider change. */}
          {reportAds && <AdSlot id="analyze-mid" />}
        </Tabs>
      )}

      {hasBossFights && (
        <div className="mt-10 border-t border-border pt-4">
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
          or when it arrives after the result does. Only under a report with
          boss pulls whose open tab shows a result: AdSense doesn't allow ads on
          error, loading or empty screens, and a site that shows them fails its
          review. */}
      {hasBossFights && reportAds && <AdSlot id="analyze-end" />}
    </main>
  );
}
