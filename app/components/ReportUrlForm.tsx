"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { invalidLinkReason, parseWCLUrl } from "@/lib/url-parser";
import { DEMO_REPORT, demoReportPath } from "@/lib/demo-report";
import { buildLogsUrl } from "@/lib/game-versions";
import { withParams } from "@/lib/report-url";
import posthog from "posthog-js";

// Shows in the empty field. A public report, so it really opens if someone types it.
const EXAMPLE = `e.g. ${buildLogsUrl("tbc", DEMO_REPORT.code).replace("https://", "")}`;

export default function ReportUrlForm({
  destination = "report",
  initialUrl = "",
  compact = false,
  failed,
}: {
  /** Where the link opens: the raid or raider it names, or straight on the audit. */
  destination?: "report" | "audit";
  initialUrl?: string;
  /** Only the field, without the example report. */
  compact?: boolean;
  /** The report on screen that didn't load. Sending the same link again retries it. */
  failed?: { code: string; retry: () => void };
}) {
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState("");
  const [opening, startOpening] = useTransition();
  const router = useRouter();

  const fail = (message: string) => {
    setError(message);
    inputRef.current?.focus();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (opening) return;
    if (!url.trim()) return fail("Paste a report link first.");

    const parsed = parseWCLUrl(url);
    if (!parsed) {
      const reason = invalidLinkReason(url);
      posthog.capture("report_url_invalid", { reason });
      return fail(
        reason === "character_page"
          ? "That's a character page. Open one of their logs and paste that link."
          : "That isn't a Warcraft Logs report link. Open your log and copy its address.",
      );
    }

    setError("");
    posthog.capture("report_submitted", {
      report_code: parsed.code,
      has_fight: !!parsed.fightId || !!parsed.lastFight,
      has_source: !!parsed.sourceId,
    });

    // Opening the page we're already on does nothing.
    if (failed?.code === parsed.code && !parsed.fightId && !parsed.lastFight && !parsed.sourceId) return failed.retry();

    const query = withParams("", {
      fight: parsed.lastFight ? "last" : parsed.fightId || null,
      source: parsed.sourceId || null,
      tab: destination === "audit" ? "cla" : null,
    });
    startOpening(() => router.push(`/analyze/${parsed.code}${query}`));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full space-y-4">
      <div className="space-y-2">
        <label htmlFor={inputId} className="block text-sm font-medium">
          Warcraft Logs report link
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            ref={inputRef}
            id={inputId}
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            placeholder={EXAMPLE}
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setError("");
            }}
            readOnly={opening}
            className="h-12 text-base sm:flex-1"
          />
          <Button type="submit" size="lg" variant={failed ? "outline" : "default"} aria-disabled={opening} className="sm:w-40">
            {opening ? "Opening…" : "Analyze report"}
          </Button>
        </div>
        <div role="alert">
          {error && (
            <p id={errorId} className="flex items-start gap-2 text-sm text-status-bad">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {error}
            </p>
          )}
        </div>
      </div>

      {!compact && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          No log handy?
          <Button asChild variant="outline">
            {/* Not prefetched: opening a report asks Warcraft Logs for it. */}
            <Link
              href={demoReportPath(destination === "audit" ? "cla" : "player")}
              prefetch={false}
              onClick={() => posthog.capture("demo_report_clicked", { report_code: DEMO_REPORT.code })}
            >
              Try an example {destination === "audit" ? "audit" : "report"}
            </Link>
          </Button>
        </p>
      )}
    </form>
  );
}
