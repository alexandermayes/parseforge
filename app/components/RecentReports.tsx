"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getRecentReports, type RecentReport } from "@/lib/recent-reports";
import GameSlot from "./GameSlot";
import LinkPending from "./LinkPending";

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function RecentReports() {
  const [reports, setReports] = useState<RecentReport[]>([]);

  useEffect(() => {
    // Client-only: localStorage is unavailable during SSR, so recent reports are
    // read after mount (renders null until then; not SSR-critical).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional client-only read-after-mount
    setReports(getRecentReports());
  }, []);

  if (reports.length === 0) return null;

  return (
    <section aria-labelledby="your-reports" className="space-y-4">
      <h2 id="your-reports" className="text-heading">
        Your recent reports
      </h2>
      <ul className="grid gap-x-10 border-t border-border sm:grid-cols-2 lg:grid-cols-3">
        {reports.map((r) => (
          <li key={r.code} className="min-w-0 border-b border-border">
            <Link href={`/analyze/${r.code}`} className="group flex min-h-16 items-center gap-4 py-3">
              <GameSlot icon="inv_letter_15" />
              <span className="min-w-0">
                <span className="block truncate font-medium underline-offset-4 group-hover:underline">{r.title}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {r.zone} &middot; {relativeTime(r.viewedAt)}
                </span>
              </span>
              <LinkPending />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
