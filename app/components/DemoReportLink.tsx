"use client";

import Link from "next/link";
import posthog from "posthog-js";
import { Button } from "@/components/ui/button";
import { DEMO_REPORT, demoReportPath } from "@/lib/demo-report";

/** Opens the example report, on the raider or on the audit. */
export default function DemoReportLink({
  tab,
  placement,
  children,
}: {
  tab: "player" | "cla";
  /** Where on the page it was clicked. */
  placement: "form" | "stage";
  children: string;
}) {
  return (
    <Button asChild variant="outline">
      {/* Not prefetched: opening a report asks Warcraft Logs for it. */}
      <Link
        href={demoReportPath(tab)}
        prefetch={false}
        onClick={() => posthog.capture("demo_report_clicked", { report_code: DEMO_REPORT.code, placement })}
      >
        {children}
      </Link>
    </Button>
  );
}
