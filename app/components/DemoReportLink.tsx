"use client";

import Link from "next/link";
import posthog from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { DEMO_REPORT, demoReportPath } from "@/lib/demo-report";
import LinkPending from "./LinkPending";

/** Opens the example report: on one of its raiders, on the raid or on the audit. */
export default function DemoReportLink({
  tab,
  source,
  placement,
  children,
}: {
  tab: "player" | "raid" | "cla";
  /** Another raider than the featured one, by their number in the log. */
  source?: number;
  /** Where on the page it was clicked. */
  placement: "form" | "stage" | "panel";
  children: string;
}) {
  return (
    <Button asChild variant="outline" className="press h-11 sm:h-10">
      {/* Not prefetched: opening a report asks Warcraft Logs for it. */}
      <Link
        href={demoReportPath(tab, source)}
        prefetch={false}
        onClick={() => posthog.capture("demo_report_clicked", { report_code: DEMO_REPORT.code, placement, tab })}
      >
        {children}
        <LinkPending />
      </Link>
    </Button>
  );
}
