"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type UIEvent } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import type { CastTimelineResult, TimelineRow } from "@/lib/wcl-types";
import { formatFightTime } from "@/lib/utils";
import { iconName } from "@/lib/game-art";
import { Pause, Skull } from "lucide-react";
import BentoPanel from "./BentoPanel";
import GameSlot from "./GameSlot";
import LoadError from "./LoadError";
import LoadingStatus from "./LoadingStatus";
import { SkeletonGroup } from "./Skeletons";
import SpellLink from "./SpellLink";
import type { GameVersionId } from "@/lib/game-versions";
import { useWowheadTooltips } from "@/lib/use-wowhead";

// Fixed row height every row kind shares (cast, idle, death, truncation
// notice) — the windowing math below depends on this being uniform.
const ROW_HEIGHT = 40;
// Rows rendered above/below the viewport so a fast scroll never shows a
// blank flash between paint frames.
const OVERSCAN = 10;

const CHIP =
  "min-h-8 cursor-pointer rounded-md border px-2.5 py-1 text-sm transition-colors aria-pressed:border-foreground/40 aria-pressed:bg-surface-3 aria-pressed:text-foreground border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground";

function renderRow(row: TimelineRow, key: string, gameVersion: GameVersionId) {
  if (row.kind === "idle") {
    return (
      <div key={key} className="h-10 flex items-center justify-center border-t border-dashed border-status-warn/40">
        <span className="flex items-center gap-1.5 text-caption text-status-warn">
          <Pause className="size-3" />
          Idle {((row.idleMs ?? 0) / 1000).toFixed(1)}s
        </span>
      </div>
    );
  }

  if (row.kind === "death") {
    return (
      <div key={key} className="h-10 flex items-center justify-center gap-1.5 badge-bad">
        <Skull className="size-3.5 text-status-bad" />
        <span className="text-caption font-medium">Died</span>
      </div>
    );
  }

  return (
    <div key={key} className="flex items-center gap-2 h-10 hover:bg-surface-2">
      <span className="w-14 shrink-0 text-right font-mono text-xs text-muted-foreground">
        {formatFightTime(row.fightTimeMs)}
      </span>
      <GameSlot size="sm" icon={iconName(row.abilityIcon)} />
      <span className="flex-1 min-w-0 truncate text-body-sm">
        <SpellLink name={row.abilityName ?? ""} guid={row.abilityGameID ?? 0} gameVersion={gameVersion} inList />
      </span>
      <span className="w-24 shrink-0 truncate text-right sm:w-56 text-caption text-muted-foreground">
        {row.targetName ?? "—"}
      </span>
    </div>
  );
}

interface CastTimelineProps {
  /** Whether someone asked for it. Nothing else on the page costs as much to fetch. */
  open: boolean;
  onOpen: () => void;
  result: CastTimelineResult | null;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  gameVersion: GameVersionId;
  /** Fired once per chip interaction (including clearing them). */
  onFilterToggle?: (abilityCount: number, hiddenCount: number) => void;
}

export default function CastTimeline({
  open,
  onOpen,
  result,
  loading,
  error,
  onRetry,
  gameVersion,
  onFilterToggle,
}: CastTimelineProps) {
  useWowheadTooltips([result]);

  // The abilities picked out; none means every cast shows. The first pick
  // leaves only that ability, and more picks add to it. A new fight or raider
  // starts over: state is adjusted while rendering, so no stale frame paints.
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());
  const [prevResult, setPrevResult] = useState(result);
  if (prevResult !== result) {
    setPrevResult(result);
    setPicked(new Set());
  }

  const pick = (next: ReadonlySet<number>) => {
    setPicked(next);
    const total = result?.abilityCounts.length ?? 0;
    onFilterToggle?.(total, next.size === 0 ? 0 : total - next.size);
  };
  const toggleAbility = (id: number) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    pick(next);
  };

  // Hand-rolled fixed-row-height windowing (RESEARCH.md "Don't Hand-Roll" —
  // no virtualisation dependency for a single fixed-height list). The DOM
  // node lives in a plain ref (imperative access, e.g. resetting scrollTop),
  // never in useState — a callback ref attaches/detaches the ResizeObserver
  // as the scroll container mounts/unmounts (e.g. every ability filtered
  // out, then re-shown).
  const containerElRef = useRef<HTMLDivElement | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);

  const containerRef = useCallback((node: HTMLDivElement | null) => {
    resizeObserverRef.current?.disconnect();
    resizeObserverRef.current = null;
    containerElRef.current = node;
    if (!node) {
      setViewportHeight(0);
      return;
    }
    setViewportHeight(node.clientHeight);
    const observer = new ResizeObserver(() => setViewportHeight(node.clientHeight));
    observer.observe(node);
    resizeObserverRef.current = observer;
  }, []);

  // Recompute (reset to top) whenever the filter selection changes, since
  // filtering changes the row count and therefore the spacer height. Same
  // during-render pattern as the reset above.
  const [prevPicked, setPrevPicked] = useState(picked);
  if (prevPicked !== picked) {
    setPrevPicked(picked);
    setScrollTop(0);
  }

  // Imperatively sync the DOM scroll position to match — a legitimate
  // effect (no setState call here at all), since resetting scrollTop is
  // synchronizing React with an external system (the DOM), not deriving
  // React state.
  useEffect(() => {
    if (containerElRef.current) {
      containerElRef.current.scrollTop = 0;
    }
  }, [picked]);

  const handleScroll = useCallback((e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const filteredRows = useMemo<TimelineRow[]>(() => {
    if (!result) return [];
    // Idle/death rows are structural markers, not abilities — they are
    // never hidden by the ability filter.
    return result.rows.filter((row) => row.kind !== "cast" || picked.size === 0 || picked.has(row.abilityGameID ?? -1));
  }, [result, picked]);

  const visibleCastCount = useMemo(() => filteredRows.filter((row) => row.kind === "cast").length, [filteredRows]);

  const totalHeight = filteredRows.length * ROW_HEIGHT;
  const startIndex = viewportHeight > 0 ? Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN) : 0;
  const endIndex =
    viewportHeight > 0
      ? Math.min(filteredRows.length, Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN)
      : filteredRows.length;
  const visibleRows = filteredRows.slice(startIndex, endIndex);
  const topSpacer = startIndex * ROW_HEIGHT;
  const bottomSpacer = Math.max(0, totalHeight - endIndex * ROW_HEIGHT);

  // The button that opens it goes away, so the keyboard's place moves here.
  const bodyRef = useRef<HTMLDivElement>(null);

  return (
    <BentoPanel as="h4" title="Every cast in order">
      <div ref={bodyRef} tabIndex={-1}>
        {!open && (
          <Button
            variant="outline"
            onClick={() => {
              bodyRef.current?.focus({ preventScroll: true });
              onOpen();
            }}
          >
            Show the timeline
          </Button>
        )}

        {open && loading && (
          <div className="space-y-3">
            <LoadingStatus>Loading casts.</LoadingStatus>
            <SkeletonGroup className="space-y-2">
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </SkeletonGroup>
          </div>
        )}

        {open && !loading && !!error && <LoadError error={error} onRetry={onRetry} />}

        {open && !loading && !error && result?.castCount === 0 && (
          <p className="text-sm text-muted-foreground">This log has no casts from this raider on this pull.</p>
        )}

        {open && !loading && !error && result && result.castCount > 0 && (
          <div className="space-y-3">
            {result.abilityCounts.length > 1 && (
              <div className="space-y-2">
                <p id="timeline-filter" className="text-sm text-muted-foreground">
                  Filter by ability
                </p>
                <div role="group" aria-labelledby="timeline-filter" className="flex flex-wrap gap-1.5">
                  {result.abilityCounts.map((ability) => (
                    <button
                      key={ability.abilityGameID}
                      type="button"
                      aria-pressed={picked.has(ability.abilityGameID)}
                      onClick={() => toggleAbility(ability.abilityGameID)}
                      className={CHIP}
                    >
                      {ability.abilityName}{" "}
                      <span className="text-muted-foreground tabular-nums">{ability.count ?? 0}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1">
              <p role="status" className="text-sm text-muted-foreground">
                {picked.size === 0
                  ? `${result.castCount} casts`
                  : `Showing ${visibleCastCount} of ${result.castCount} casts`}
                {result.truncated && " (the first part of the log)"}
              </p>
              {picked.size > 0 && (
                <Button variant="ghost" size="sm" onClick={() => pick(new Set())}>
                  Clear filters
                </Button>
              )}
            </div>

            {visibleCastCount === 0 ? (
              <p className="text-sm text-muted-foreground">Your filters hide every cast.</p>
            ) : (
              // Scrolls inside the panel, so a long log doesn't stretch the page. The gutter
              // keeps the rows still when a filter leaves too few to need the scrollbar.
              <div
                ref={containerRef}
                onScroll={handleScroll}
                role="region"
                aria-label="Casts in order"
                tabIndex={0}
                className="max-h-[min(30rem,70svh)] [scrollbar-gutter:stable] overflow-x-hidden overflow-y-auto rounded-sm border-y border-border"
              >
                <div style={{ height: topSpacer }} />
                {visibleRows.map((row, i) =>
                  renderRow(row, `${row.kind}-${row.fightTimeMs}-${startIndex + i}`, gameVersion),
                )}
                <div style={{ height: bottomSpacer }} />
              </div>
            )}
          </div>
        )}
      </div>
    </BentoPanel>
  );
}
