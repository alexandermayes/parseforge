"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ForgeCoin, ForgeHammer } from "./ForgeArt";
import PosterHeading from "./PosterHeading";

const LEAD = "Paste a log &";

/**
 * The first is the headline: what search and a screen reader get, and what stays for
 * someone who asks for less motion. The rest are jokes. Each has to fit on one line at
 * 320px, which is about the width of the first.
 */
const ENDINGS = ["fix your parse.", "roast the raid.", "find the AFK.", "settle the bet.", "blame the lag."];

/** The headline gets twice as long as a joke. */
const HEADLINE_MS = 6000;
const JOKE_MS = 3000;
/** From the start of the swing to the blow. Half of `hammer-swing` in globals.css. */
const WIND_UP_MS = 300;

/**
 * Home's poster line. The hammer beside it swings, and the end of the line changes where
 * it lands. One button stops the line, the coin and the hammer together.
 */
export default function RotatingHeadline({ as = "h1" }: { as?: "h1" | "p" }) {
  const [blows, setBlows] = useState(0);
  const [swinging, setSwinging] = useState(false);
  const [playing, setPlaying] = useState(true);
  const current = blows % ENDINGS.length;

  useEffect(() => {
    if (!playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const blow = current === 0 ? HEADLINE_MS : JOKE_MS;
    const swing = setTimeout(() => setSwinging(true), blow - WIND_UP_MS);
    const change = setTimeout(() => setBlows(blows + 1), blow);
    return () => {
      clearTimeout(swing);
      clearTimeout(change);
    };
  }, [blows, current, playing]);

  return (
    <div
      data-still={playing ? undefined : ""}
      className="relative w-full max-w-[75rem] max-sm:pt-14 max-sm:pb-16"
    >
      {/* The coin and the hammer have the gutters to themselves. On a phone there are none, so
          they sit above and below. Neither ever covers a letter. */}
      <div className="forge-idle absolute top-0 left-0 w-[clamp(3.5rem,10vw,9.5rem)] sm:-top-[8%]">
        <ForgeCoin />
      </div>
      <PosterHeading
        as={as}
        size="poster"
        label={`${LEAD} ${ENDINGS[0]}`}
        className="relative text-center text-[13.2vw] whitespace-nowrap sm:text-[min(10vw,8.75rem)]"
      >
        <span className="block">{LEAD}</span>{" "}
        {/* A new key each time, so every blow lands on new words. */}
        <span key={blows} className={cn("mx-auto block w-fit", blows > 0 && "animate-knock")}>
          {ENDINGS[current]}
        </span>
      </PosterHeading>
      <div className="forge-idle absolute right-0 bottom-0 w-[clamp(4rem,10vw,9.5rem)] [animation-delay:-1.7s] sm:-bottom-[10%]">
        <div className={cn(swinging && "animate-hammer-swing")} onAnimationEnd={() => setSwinging(false)}>
          <ForgeHammer />
        </div>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="absolute bottom-0 left-0 size-11 text-muted-foreground motion-reduce:hidden"
        aria-label={playing ? "Stop changing the headline" : "Keep changing the headline"}
        onClick={() => setPlaying(!playing)}
      >
        {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
      </Button>
    </div>
  );
}
