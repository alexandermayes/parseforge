import type { CSSProperties } from "react";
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

/**
 * ParseForge at work: the hammer comes down on a hot blank, over and over. The
 * blank has no letter yet. That is the grade, and it lands with the result.
 * Decoration: put it in a `ForgeLoading`, which says what is loading. Set the
 * width with `--forge`.
 */
export default function ForgeLoader({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("forge-loader", className)}>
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
