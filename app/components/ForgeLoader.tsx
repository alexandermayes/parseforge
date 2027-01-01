"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import Image from "next/image";
import cold from "@/app/art/blank-cold.png";
import hot from "@/app/art/blank-hot.png";
import hammer from "@/app/art/forge-hammer.png";
import { cn } from "@/lib/utils";

/** Which way each spark flies, in degrees from straight right, and how far, as a share of the loader. */
const SPARKS = [
  [-168, 40],
  [-150, 54],
  [-133, 38],
  [-112, 56],
  [-94, 42],
  [-71, 52],
  [-48, 34],
  [-20, 46],
  [14, 32],
  [164, 34],
] as const;

/** When the first loader's hammer first went up, on the page's own clock. */
let firstBlow: number | null = null;

/**
 * One loader often takes over from another: the log opens, then its raid loads,
 * then a raider. Each would start its swing from the top, so the hammer would
 * jump back up mid-blow. They all keep the time of the first one instead, and
 * the smith never misses a beat.
 */
function keepTime(loader: Element) {
  const animations = loader.getAnimations({ subtree: true });
  if (firstBlow === null) {
    // A loader the server drew is already swinging, and sets the time.
    const running = animations.find((a) => typeof a.startTime === "number");
    firstBlow = Number(running?.startTime ?? document.timeline.currentTime ?? 0);
  }
  for (const animation of animations) {
    if (animation.startTime !== firstBlow) animation.startTime = firstBlow;
  }
}

let watcher: MutationObserver | null = null;

/**
 * While a loader is up, the next one may come as HTML the server streams in,
 * which is on the page before React knows it. This sees it arrive and sets its
 * time before it is painted. It stops looking when the last loader has gone.
 */
function watch() {
  if (watcher) return;
  watcher = new MutationObserver((records) => {
    for (const { addedNodes } of records) {
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches(".forge-loader")) keepTime(node);
        else node.querySelectorAll(".forge-loader").forEach(keepTime);
      }
    }
    if (document.querySelector(".forge-loader")) return;
    watcher?.disconnect();
    watcher = null;
  });
  watcher.observe(document.body, { childList: true, subtree: true });
}

/**
 * Goes beside a `Suspense` whose fallback has a loader in it. React never runs
 * a fallback the server drew, so that loader can't say when it started. This
 * reads the time off it, for the loader that streams in after it to keep.
 */
export function ForgeBeat() {
  useLayoutEffect(() => {
    const drawn = document.querySelectorAll(".forge-loader");
    drawn.forEach(keepTime);
    if (drawn.length) watch();
  }, []);
  return null;
}

/**
 * ParseForge at work: the hammer comes down on a hot blank, over and over. The
 * blank has no letter yet. That is the grade, and it lands with the result.
 * Decoration: put it in a `ForgeLoading`, which says what is loading. Set the
 * width with `--forge`.
 */
export default function ForgeLoader({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    keepTime(ref.current);
    watch();
  }, []);

  return (
    <span ref={ref} aria-hidden className={cn("forge-loader", className)}>
      <span className="forge-loader-heat" />
      <span className="forge-loader-blank">
        <Image
          src={cold}
          alt=""
          width={400}
          height={400}
          sizes="128px"
          loading="eager"
          fetchPriority="high"
          draggable={false}
        />
        <Image
          src={hot}
          alt=""
          width={400}
          height={400}
          sizes="128px"
          loading="eager"
          fetchPriority="high"
          draggable={false}
          className="forge-loader-hot"
        />
      </span>
      <span className="forge-loader-flash" />
      {SPARKS.map(([angle, distance]) => (
        <span
          key={angle}
          className="forge-loader-spark"
          style={{ "--angle": `${angle}deg`, "--distance": distance / 100 } as CSSProperties}
        />
      ))}
      <Image
        src={hammer}
        alt=""
        width={400}
        height={400}
        sizes="128px"
        loading="eager"
        fetchPriority="high"
        draggable={false}
        className="forge-loader-hammer"
      />
    </span>
  );
}
