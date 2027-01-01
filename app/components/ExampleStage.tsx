"use client";

import { useEffect, useId, useState } from "react";
import { Pause, Play } from "lucide-react";
import posthog from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { classColor, percentileColor } from "@/lib/constants";
import { DEMO_BOSS, DEMO_RAIDERS, type DemoRaider } from "@/lib/demo-pull";
import { cn, formatOrdinal } from "@/lib/utils";
import DemoReportLink from "./DemoReportLink";
import GameSlot from "./GameSlot";
import GradeStamp from "./GradeStamp";
import PosterHeading from "./PosterHeading";
import Stage from "./Stage";
import StatHero from "./StatHero";

const EACH_MS = 5000;

function Result({ raider }: { raider: DemoRaider }) {
  return (
    <div className="grid h-full gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-6">
        <PosterHeading as="h3" className="text-[clamp(2rem,5cqi,3.5rem)]">
          <span style={{ color: classColor(raider.className) }}>
            {raider.spec} {raider.className}
          </span>
        </PosterHeading>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-6 sm:gap-x-10">
          <StatHero value={String(raider.perSecond)} unit={raider.unit} />
          <div className="flex flex-col items-center gap-3 max-sm:w-min">
            <GradeStamp grade={raider.grade} size="lg" />
            <p className="text-center text-sm text-stage-muted">Prep and play: {raider.score}%</p>
          </div>
        </div>
        <p className="text-lg">
          <span className={cn("font-medium", percentileColor(raider.percentile))}>
            {formatOrdinal(raider.percentile)} percentile.
          </span>{" "}
          <span className="text-stage-muted">{raider.gap}% below the median of the top 100.</span>
        </p>
      </div>
      <div className="flex flex-col items-start gap-4 border-border max-lg:border-t max-lg:pt-8 lg:justify-center lg:border-l lg:pl-10">
        <p className="text-sm font-semibold text-primary">Fix this first</p>
        <p className="text-3xl leading-tight font-semibold tracking-tight text-balance">{raider.fix}</p>
        <DemoReportLink tab="player" source={raider.source} placement="stage">
          See the report
        </DemoReportLink>
      </div>
    </div>
  );
}

/**
 * Three raiders from one real pull, five seconds each. It waits while someone
 * points at it or tabs into it, and stops for good once they pick a raider. All
 * three share one grid cell, so a change never moves the page.
 */
export default function ExampleStage() {
  const titleId = useId();
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!playing || held || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const next = setTimeout(() => setCurrent((current + 1) % DEMO_RAIDERS.length), EACH_MS);
    return () => clearTimeout(next);
  }, [current, playing, held]);

  return (
    <Stage
      glow={classColor(DEMO_RAIDERS[current].className)}
      aria-labelledby={titleId}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-5 lg:mb-10">
        <h2 id={titleId} className="text-lg text-stage-muted">
          A real pull on {DEMO_BOSS}
        </h2>
        <div role="group" aria-label="Example raiders" className="flex items-center gap-2">
          {DEMO_RAIDERS.map(({ source, className }, i) => (
            <button
              key={source}
              type="button"
              aria-pressed={i === current}
              onClick={() => {
                setCurrent(i);
                setPlaying(false);
                posthog.capture("example_raider_picked", { class_name: className });
              }}
              className={cn(
                "press flex min-h-11 items-center gap-2 text-sm sm:pr-2 font-medium hover:text-stage-foreground",
                i !== current && "text-stage-muted",
              )}
            >
              <GameSlot icon={`classicon_${className.toLowerCase()}`} lit={i === current} />
              {/* The raider's class is in the heading below, so a phone can do with the icons. */}
              <span className="max-sm:sr-only">{className}</span>
            </button>
          ))}
          <Button
            variant="ghost"
            size="icon"
            className="size-11 motion-reduce:hidden"
            aria-label={playing ? "Stop changing raiders" : "Change raiders every five seconds"}
            onClick={() => {
              setPlaying(!playing);
              // Asked for, so it doesn't wait for them to look away.
              setHeld(false);
            }}
          >
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
          </Button>
        </div>
      </div>
      <div className="grid">
        {DEMO_RAIDERS.map((raider, i) => (
          <div key={raider.source} className={cn("col-start-1 row-start-1", i !== current && "invisible")}>
            {/* A new key each time it comes on, so the number lands again. */}
            <Result key={String(i === current)} raider={raider} />
          </div>
        ))}
      </div>
    </Stage>
  );
}
