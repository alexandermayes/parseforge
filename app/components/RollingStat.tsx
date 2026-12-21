"use client";

import { useEffect, useState } from "react";
import StatHero from "./StatHero";

const ROLL_MS = 400;

const whole = (n: number) => Math.round(n).toLocaleString("en-US");

/**
 * A hero number that rolls to its value from the one it replaces, so changing
 * raider or pull reads as a change and not as a new page. The first number
 * somebody sees doesn't roll.
 */
export default function RollingStat({
  value,
  from,
  unit,
  className,
}: {
  value: number;
  /** The number that was here before; null for the first one. */
  from: number | null;
  unit: string;
  className?: string;
}) {
  const [shown, setShown] = useState(from ?? value);

  useEffect(() => {
    if (from === null) return;
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ROLL_MS;
    const start = performance.now();
    let frame = requestAnimationFrame(function roll(now) {
      const done = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
      setShown(value + (from - value) * (1 - done) ** 4);
      if (done < 1) frame = requestAnimationFrame(roll);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, from]);

  return <StatHero value={whole(shown)} sizedFor={whole(value)} unit={unit} className={className} />;
}
