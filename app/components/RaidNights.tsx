"use client";

import { useId } from "react";
import Link from "next/link";
import posthog from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { ART } from "@/lib/game-art";
import { GAME_VERSIONS } from "@/lib/game-versions";
import { bossOutcome, logFacts, type GuildLog, type RaidNight } from "@/lib/raid-nights";
import { cn } from "@/lib/utils";
import BentoPanel from "./BentoPanel";
import BossIcon from "./BossIcon";
import GameSlot from "./GameSlot";
import LinkPending from "./LinkPending";
import PosterHeading from "./PosterHeading";
import Stage from "./Stage";

/** Where a log opens: its raid, on the pull the report would pick anyway. */
export function raidPath(code: string): string {
  return `/analyze/${code}?tab=raid`;
}

type Place = "stage" | "list" | "also";

function opened(place: Place, log: GuildLog) {
  posthog.capture("guild_report_opened", { place, report_code: log.code, pulls: log.pulls });
}

const sameYear = (ms: number) => new Date(ms).getFullYear() === new Date().getFullYear();

/**
 * The night's date in the reader's own time zone. The server renders it in its
 * own, so the browser's version replaces it without a warning.
 */
export function NightDate({ ms, withTime = false, className }: { ms: number; withTime?: boolean; className?: string }) {
  const date = new Date(ms);
  const day = date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(!sameYear(ms) && { year: "numeric" }),
  });
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return (
    <time dateTime={date.toISOString()} className={className} suppressHydrationWarning>
      {withTime ? `${day}, ${time}` : day}
    </time>
  );
}

function zoneName(log: GuildLog): string {
  return log.zone ?? log.title;
}

/** The other logs of a night, each by whoever logged it. */
function AlsoLogged({ logs, onStage = false }: { logs: GuildLog[]; onStage?: boolean }) {
  if (logs.length === 0) return null;
  return (
    <p className={cn("text-sm", onStage ? "text-stage-muted" : "text-muted-foreground")}>
      Also logged by{" "}
      {logs.map((log, i) => (
        <span key={log.code}>
          {i > 0 && (i === logs.length - 1 ? " and " : ", ")}
          <Link href={raidPath(log.code)} prefetch={false} className="link" onClick={() => opened("also", log)}>
            {log.owner}
            <LinkPending />
          </Link>
        </span>
      ))}
    </p>
  );
}

/** The newest night, on the stage. Lit in gold when something died. */
export function RaidNightStage({ night }: { night: RaidNight }) {
  const headingId = useId();
  const { main } = night;
  return (
    <Stage
      glow={main.kills > 0 ? "var(--forge-mid)" : undefined}
      aria-labelledby={headingId}
      className="space-y-8 sm:p-8 lg:p-10"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
        <div className="min-w-0 space-y-3">
          <p className="text-stage-muted">
            Last raid night &middot; <NightDate ms={night.startTime} withTime />
          </p>
          <PosterHeading id={headingId} className="text-[clamp(1.875rem,5cqi,3.5rem)] break-words">
            {zoneName(main)}
          </PosterHeading>
          <p className="text-stage-muted tabular-nums">
            {logFacts(main)} &middot; {GAME_VERSIONS[main.gameVersion].label}
          </p>
        </div>
        <Button asChild size="lg" className="press">
          <Link href={raidPath(main.code)} prefetch={false} onClick={() => opened("stage", main)}>
            Analyze raid
            <LinkPending />
          </Link>
        </Button>
      </div>

      {main.bosses.length > 0 && (
        <ul aria-label="Bosses" className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {main.bosses.map((boss) => (
            <li key={boss.encounterID} className="flex min-w-0 items-center gap-3">
              <BossIcon id={boss.encounterID} />
              <div className="min-w-0">
                <p className="font-medium break-words">{boss.name}</p>
                <p className={cn("text-sm tabular-nums", boss.kill ? "text-status-good" : "text-stage-muted")}>
                  {bossOutcome(boss)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AlsoLogged logs={night.others} onStage />
    </Stage>
  );
}

/** Every night before it, newest first, each with the log to open. */
export function RaidNightList({ nights }: { nights: RaidNight[] }) {
  if (nights.length === 0) return null;
  return (
    <BentoPanel title="Earlier raid nights">
      <ul className="divide-y divide-border">
        {nights.map((night) => (
          <li
            key={night.startTime}
            className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-5"
          >
            <GameSlot icon={ART.kills} count={night.main.kills || undefined} dim={night.main.kills === 0} />
            <div className="min-w-0 space-y-1">
              <p className="font-medium break-words">
                <NightDate ms={night.startTime} /> &middot; {zoneName(night.main)}
              </p>
              <p className="text-sm text-muted-foreground tabular-nums">{logFacts(night.main)}</p>
              <AlsoLogged logs={night.others} />
            </div>
            <Button asChild variant="outline" className="press col-start-2 justify-self-start sm:col-start-auto">
              <Link href={raidPath(night.main.code)} prefetch={false} onClick={() => opened("list", night.main)}>
                Analyze
                <LinkPending />
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </BentoPanel>
  );
}
