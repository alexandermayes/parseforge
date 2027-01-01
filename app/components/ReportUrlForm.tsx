"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { invalidLinkReason, parseWCLUrl } from "@/lib/url-parser";
import { DEMO_REPORT } from "@/lib/demo-report";
import { buildLogsUrl } from "@/lib/game-versions";
import { withParams } from "@/lib/report-url";
import { cn } from "@/lib/utils";
import posthog from "@/lib/analytics";
import DemoReportLink from "./DemoReportLink";

// Shows in the empty field. A public report, so it really opens if someone types it.
const EXAMPLE = `e.g. ${buildLogsUrl("tbc", DEMO_REPORT.code).replace("https://", "")}`;

export default function ReportUrlForm({
  destination = "report",
  initialUrl = "",
  compact = false,
  poster = false,
  failed,
}: {
  /** Where the link opens: the raid or raider it names, or straight on the audit. */
  destination?: "report" | "audit";
  initialUrl?: string;
  /** Only the field, without the example report. */
  compact?: boolean;
  /** Under a poster line, where pasting a link is the only thing to do. */
  poster?: boolean;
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
    <form
      onSubmit={handleSubmit}
      noValidate
      data-route-pending={opening || undefined}
      className="w-full space-y-4"
    >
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
            className={cn("h-12 text-base sm:flex-1", poster && "h-14 px-4 text-lg sm:h-16 md:text-lg")}
          />
          <Button
            type="submit"
            size="lg"
            variant={failed ? "outline" : "default"}
            aria-disabled={opening}
            className={cn("press sm:w-40", poster && "h-14 text-lg font-semibold sm:h-16 sm:w-48")}
          >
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
          <DemoReportLink tab={destination === "audit" ? "cla" : "player"} placement="form">
            {destination === "audit" ? "Try an example audit" : "Try an example report"}
          </DemoReportLink>
        </p>
      )}
    </form>
  );
}
