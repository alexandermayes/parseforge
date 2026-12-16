"use client";

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Link2, Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import FightSelector from "@/app/components/FightSelector";
import PlayerSelector from "@/app/components/PlayerSelector";
import AnalysisView, { AnalysisLoading } from "@/app/components/AnalysisView";
import RaidOverview, { RaidOverviewLoading } from "@/app/components/RaidOverview";
import CLAView, { CLALoading } from "@/app/components/CLAView";
import PlayerQuickGrid from "@/app/components/PlayerQuickGrid";
import AdSlot from "@/app/components/AdSlot";
import { ShineBorder } from "@/components/ui/shine-border";
import posthog from "posthog-js";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useReportMeta, useFightPlayers } from "./hooks/useReportMeta";
import { useRaidOverview } from "./hooks/useRaidOverview";
import { usePlayerAnalysis } from "./hooks/usePlayerAnalysis";
import { useCLA } from "./hooks/useCLA";
import { MAX_CLA_FIGHTS } from "@/lib/constants";
import { buildReportShareUrl, parseShareRef } from "@/lib/share-links";
import { buildLogsUrl, getGameVersion } from "@/lib/game-versions";
import { Badge } from "@/components/ui/badge";

type TabMode = "player" | "raid" | "cla";

const TAB_MODES: readonly TabMode[] = ["player", "raid", "cla"] as const;

function isTabMode(value: string | null): value is TabMode {
  return value != null && (TAB_MODES as readonly string[]).includes(value);
}

export default function AnalyzeClient({ reportCode }: { reportCode: string }) {
  const searchParams = useSearchParams();
  const router = useRouter();

  // `tab` wins when present and valid; otherwise a `source` param means the
  // visitor arrived via a player permalink, so the Player tab opens straight
  // into that player's analysis (D-12). Everything else about tab state is
  // unchanged.
  const [activeTab, setActiveTab] = useState<TabMode>(() => {
    const tabParam = searchParams.get("tab");
    if (isTabMode(tabParam)) return tabParam;
    return searchParams.get("source") ? "player" : "raid";
  });

  const [selectedFight, setSelectedFight] = useState<number | null>(
    searchParams.get("fight") ? parseInt(searchParams.get("fight")!, 10) : null
  );
  const [selectedSource, setSelectedSource] = useState<number | null>(
    searchParams.get("source")
      ? parseInt(searchParams.get("source")!, 10)
      : null
  );

  // Update a URL search param without navigation
  const updateUrlParam = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(window.location.search);
      if (value !== null) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      router.replace(`?${params.toString()}`, { scroll: false });
    },
    [router]
  );

  // Sync active tab to URL params
  const switchTab = useCallback(
    (tab: TabMode) => {
      setActiveTab(tab);
      posthog.capture("tab_switched", { tab });
      updateUrlParam("tab", tab);
    },
    [updateUrlParam]
  );

  // ─── Data hooks ───────────────────────────────────────────────────
  const { report, reportError, reportLoading } = useReportMeta(
    reportCode, selectedFight, setSelectedFight, updateUrlParam
  );
  const { players: fightPlayers } = useFightPlayers(reportCode, selectedFight);

  // ─── Analysis mode hooks ──────────────────────────────────────────
  const raid = useRaidOverview(reportCode, selectedFight, activeTab);
  const player = usePlayerAnalysis(reportCode, selectedFight, selectedSource, activeTab);
  const cla = useCLA(reportCode, report, selectedFight, activeTab);

  // The Raid tab's awards panel needs the selected fight's kill/wipe outcome;
  // this is the only source of that context (D-06).
  const selectedFightEntry = useMemo(
    () => report?.fights.find((f) => f.id === selectedFight) ?? null,
    [report, selectedFight]
  );

  // Player quick-jump handler: switch to player tab + select player
  const handlePlayerClick = useCallback(
    (sourceId: number) => {
      player.clear();
      setSelectedSource(sourceId);
      updateUrlParam("source", String(sourceId));
      switchTab("player");
    },
    // player.clear is stable; depending on the whole `player` object would
    // re-create this callback on every analysis-state change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [switchTab, updateUrlParam, player.clear]
  );

  // A log of nothing but trash loads fine and then has nothing to show.
  const hasBossFights = !!report && report.fights.length > 0;

  const [copied, setCopied] = useState(false);

  const handleShareLink = useCallback(() => {
    const url = buildReportShareUrl(window.location.origin, { reportCode, fightId: selectedFight });
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      posthog.capture("share_link_copied", { report_code: reportCode, url });
      posthog.capture("share_action", {
        kind: "report_link",
        report_code: reportCode,
        fight_id: selectedFight,
        tab: activeTab,
      });
      setTimeout(() => setCopied(false), 2000);
    });
  }, [reportCode, selectedFight, activeTab]);

  // A report that passes URL validation but fails to load (most often a
  // private/permission-gated log) was previously a silent drop-off. Capture it
  // so the leak is measurable.
  useEffect(() => {
    if (reportError) {
      posthog.capture("report_load_failed", {
        report_code: reportCode,
        error: reportError.message,
      });
    }
  }, [reportError, reportCode]);

  // Inbound attribution (D-16): capture exactly one `share_landing` for a
  // recognised `ref` value, then strip `ref` from the address bar so it never
  // rides along into a link the visitor copies next. Guarded by a ref (not
  // state) so this runs exactly once per mount even though stripping the
  // param changes `searchParams` on the next render.
  const refCaptureRanRef = useRef(false);
  useEffect(() => {
    if (refCaptureRanRef.current) return;
    refCaptureRanRef.current = true;

    const rawRef = searchParams.get("ref");
    if (rawRef === null) return;

    const resolvedRef = parseShareRef(rawRef);
    if (resolvedRef !== null) {
      posthog.capture("share_landing", { ref: resolvedRef, report_code: reportCode });
    }
    updateUrlParam("ref", null);
    // Intentionally runs once on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="py-6 space-y-6">
      {/* Report header */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-heading-lg truncate">
            {reportLoading ? (
              <Skeleton className="h-7 w-64" />
            ) : report ? (
              <a
                href={buildLogsUrl(report.gameVersion, reportCode)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gradient-gold hover:underline"
              >
                {report.title}
              </a>
            ) : (
              `Report: ${reportCode}`
            )}
          </h1>
          {report && (
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <Badge variant="outline">{getGameVersion(report.gameVersion).label}</Badge>
              <p className="text-caption">
                by {report.owner} &middot; {report.zone}
              </p>
            </div>
          )}
        </div>
        {report && (
          <Button
            variant="default"
            size="sm"
            onClick={handleShareLink}
            className="shrink-0"
            data-protected="share-header"
          >
            {copied ? (
              <>
                <Check className="size-3.5 text-status-good" />
                Copied!
              </>
            ) : (
              <>
                <Link2 className="size-3.5" />
                Share
              </>
            )}
          </Button>
        )}
      </div>

      {/* Error state */}
      {reportError && (
        <Alert variant="destructive">
          <AlertDescription>
            {reportError.message ||
              "Couldn't load this report. Check the Warcraft Logs URL and try again."}{" "}
            If this is a private log, set its visibility to Public (or Unlisted)
            on Warcraft Logs, then reload.{" "}
            <a
              href={`https://www.warcraftlogs.com/reports/${reportCode}`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-medium whitespace-nowrap"
            >
              Open on Warcraft Logs ↗
            </a>
          </AlertDescription>
        </Alert>
      )}

      {report && !hasBossFights && (
        <Alert>
          <AlertDescription>
            This log has no boss fights in it. ParseForge analyzes boss pulls, so
            paste a log that includes at least one.
          </AlertDescription>
        </Alert>
      )}

      {/* Tab switcher */}
      {hasBossFights && (
        <div className="relative glass flex flex-wrap gap-1 p-1 rounded-lg w-fit">
          <ShineBorder
            shineColor={["var(--gold-from)", "var(--arcane-from)"]}
            borderWidth={1}
            duration={10}
          />
          {(
            [
              { key: "raid" as const, label: "Raid Overview" },
              { key: "player" as const, label: "Player Analysis" },
              { key: "cla" as const, label: "Buff & Gear Audit" },
            ] as const
          ).map(({ key, label }) => (
            <button
              key={key}
              onClick={() => switchTab(key)}
              aria-pressed={activeTab === key}
              className={`relative px-3 py-1 rounded-md text-sm font-medium transition-all duration-200 ${
                activeTab === key
                  ? "bg-surface-2 text-foreground shadow-sm tab-active-gold"
                  : "text-muted-foreground hover:text-foreground hover:bg-surface-3"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Selectors */}
      {hasBossFights && (
        <div className="flex flex-wrap items-end gap-4 min-h-[4.5rem]">
          <div className="space-y-1">
            <p className="text-heading-sm text-muted-foreground">Fight</p>
            <FightSelector
              fights={report.fights}
              selectedFightId={selectedFight}
              onSelect={(id) => {
                setSelectedFight(id);
                updateUrlParam("fight", String(id));
                const fight = report.fights.find((f) => f.id === id);
                posthog.capture("fight_selected", { report_code: reportCode, fight_id: id, fight_name: fight?.name });
              }}
            />
          </div>

          {activeTab === "player" && (
            <div className="space-y-1">
              <p className="text-heading-sm text-muted-foreground">Player</p>
              <PlayerSelector
                players={fightPlayers ?? report.players}
                selectedSourceId={selectedSource}
                onSelect={(id) => {
                  setSelectedSource(id);
                  updateUrlParam("source", String(id));
                  const p = (fightPlayers ?? report.players).find((pl) => pl.id === id);
                  posthog.capture("player_selected", { report_code: reportCode, player_name: p?.name, player_class: p?.type });
                }}
              />
            </div>
          )}

          {/* Every tab auto-runs on selection, so this is a secondary
              refresh/retry control — not a primary action the user must click
              (the old "Analyze/Load/Run Audit" CTA implied a manual step that
              didn't exist and drove header rageclicks). */}
          {(() => {
            const activeLoading =
              activeTab === "player" ? player.loading :
              activeTab === "cla" ? cla.loading :
              raid.loading;
            return (
              <Button
                variant="outline"
                size="sm"
                onClick={
                  activeTab === "player" ? player.run :
                  activeTab === "cla" ? cla.run :
                  raid.run
                }
                disabled={
                  activeTab === "player" ? (!selectedFight || !selectedSource || player.loading) :
                  activeTab === "cla" ? cla.loading :
                  (!selectedFight || raid.loading)
                }
                title="Re-fetch this view from Warcraft Logs"
              >
                <RefreshCw className={activeLoading ? "animate-spin" : ""} />
                {activeLoading ? "Refreshing…" : "Refresh"}
              </Button>
            );
          })()}
        </div>
      )}

      {/* Loading skeleton for report */}
      {reportLoading && (
        <div className="flex gap-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-10 w-28" />
        </div>
      )}

      {/* Reserved ad slot — mounted inside the same `report &&` condition as
          the tab switcher/selectors above, so the box appears the moment
          the shell renders rather than arriving later and pushing the tab
          body down after paint (D-02, D-06). One mount serves all three
          tabs; it is not inside any tab-content block. */}
      {report && <AdSlot id="analyze-mid" />}

      {/* Player Analysis tab content */}
      {activeTab === "player" && (
        <>
          {player.error && (
            <Alert variant="destructive">
              <AlertDescription>{player.error}</AlertDescription>
            </Alert>
          )}
          {player.loading && <AnalysisLoading />}
          {player.result && !player.loading && (
            <div className="space-y-4">
              <button
                onClick={() => { player.clear(); setSelectedSource(null); updateUrlParam("source", null); }}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
              >
                &larr; All Players
              </button>
              <AnalysisView
                data={player.result}
                previousSnapshot={player.previousSnapshot}
                reportCode={reportCode}
                fightId={selectedFight}
                sourceId={selectedSource}
              />
            </div>
          )}
          {!player.result && !player.loading && !player.error && raid.result && (
            <PlayerQuickGrid
              players={raid.result.players}
              onPlayerClick={handlePlayerClick}
            />
          )}
          {!player.result && !player.loading && !player.error && raid.loading && (
            <AnalysisLoading />
          )}
        </>
      )}

      {/* Raid Overview tab content */}
      {activeTab === "raid" && (
        <>
          {raid.error && (
            <Alert variant="destructive">
              <AlertDescription>{raid.error}</AlertDescription>
            </Alert>
          )}
          {raid.loading && <RaidOverviewLoading />}
          {raid.result && !raid.loading && (
            <RaidOverview
              data={raid.result}
              onPlayerClick={handlePlayerClick}
              reportCode={reportCode}
              fight={selectedFightEntry}
              // True when the visitor arrived via an awards permalink (D-12) —
              // the Raid tab is already the default in that case; the panel
              // scrolls itself into view once this is true.
              openAwards={searchParams.get("view") === "awards"}
            />
          )}
        </>
      )}

      {/* CLA tab content */}
      {activeTab === "cla" && (
        <>
          {cla.result && !cla.loading && cla.killCount > 1 && (
            <div className="space-y-1">
              <p className="text-heading-sm text-muted-foreground">Showing</p>
              <Select
                value={String(cla.fightSelection)}
                onValueChange={(v) => {
                  if (v !== "all") cla.setFightSelection(parseInt(v, 10));
                  else if (cla.result!.fights.length > 1) cla.setFightSelection("all");
                  else cla.checkAllKills();
                }}
              >
                <SelectTrigger className="w-full sm:w-64" aria-label="Fights shown">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {cla.killCount === MAX_CLA_FIGHTS ? "First" : "All"} {cla.killCount} boss kills (average)
                  </SelectItem>
                  {cla.result.fights.map((f) => (
                    <SelectItem key={f.id} value={String(f.id)}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {cla.error && (
            <Alert variant="destructive">
              <AlertDescription>{cla.error}</AlertDescription>
            </Alert>
          )}
          {cla.loading && <CLALoading />}
          {cla.result && !cla.loading && (
            <CLAView
              data={cla.result}
              selectedFightId={cla.fightSelection}
              onCheckAllKills={cla.killCount > 1 ? cla.checkAllKills : undefined}
            />
          )}
        </>
      )}
      {/* Guide links — cross-link to SEO content */}
      {(player.result || raid.result || cla.result) && (
        <div className="border-t border-white/[0.06] pt-6 mt-8">
          <p className="text-xs text-muted-foreground mb-2">Improve your performance</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <a href="/guides/how-to-analyze-wow-classic-logs" className="text-gold-from hover:underline">How to Analyze Logs</a>
            <a href="/guides/improve-dps-wow-classic" className="text-gold-from hover:underline">Improve Your DPS</a>
            <a href="/guides/raid-preparation-checklist" className="text-gold-from hover:underline">Raid Prep Checklist</a>
          </div>
        </div>
      )}

      {/* Reserved ad slot — last child of <main>, after the guide-links
          block, so nothing below it can shift when it collapses. Renders
          unconditionally so it does not appear/disappear as results load. */}
      <AdSlot id="analyze-end" />
    </main>
  );
}
