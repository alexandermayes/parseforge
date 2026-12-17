"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";

const SLOW_AFTER_MS = 8000;

/** Says what is loading, and after a while that it hasn't stalled. */
export default function LoadingStatus({ children }: { children: string }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground">
      <LoaderCircle aria-hidden className="mt-0.5 size-4 shrink-0 animate-spin" />
      <span>
        {children}
        {slow && " Still working: Warcraft Logs can be slow with a long fight."}
      </span>
    </p>
  );
}
