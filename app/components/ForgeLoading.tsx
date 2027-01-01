"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import ForgeLoader from "./ForgeLoader";

const NOTE_MS = 2700;

/**
 * The wait for a result, where the result will be: the smith at work, what is
 * loading, and what is being worked out. The notes play once and end by saying
 * it's slow, so nothing here goes round in circles. Give it a `key` that changes
 * with what is loading, and it starts over.
 */
export default function ForgeLoading({
  notes,
  slow = "Still working. Long fights take a while.",
  className,
  children,
}: {
  /** From `lib/loading-notes.ts`. */
  notes: readonly string[];
  /** What to say once the notes have run out. */
  slow?: string;
  className?: string;
  /** What is loading, in one sentence. */
  children: string;
}) {
  const [step, setStep] = useState(0);
  const isSlow = step >= notes.length;

  useEffect(() => {
    if (isSlow) return;
    const timer = setTimeout(() => setStep(step + 1), NOTE_MS);
    return () => clearTimeout(timer);
  }, [step, isSlow]);

  return (
    <div className={cn("flex items-center gap-x-6 gap-y-5 max-sm:flex-col max-sm:items-start sm:gap-x-9", className)}>
      <ForgeLoader className="[--forge:8.5rem] sm:[--forge:11rem]" />
      <div className="min-w-0 space-y-1.5">
        {/* A screen reader hears what is loading, and once more if it's slow. */}
        <p role="status" className="text-xl leading-snug font-semibold text-balance sm:text-2xl">
          {children}
          {isSlow && <span className="sr-only"> {slow}</span>}
        </p>
        <p key={step} aria-hidden className="animate-switch text-muted-foreground">
          {isSlow ? slow : notes[step]}
        </p>
      </div>
    </div>
  );
}
