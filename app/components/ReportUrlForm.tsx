"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { parseWCLUrl } from "@/lib/url-parser";
import { DEMO_REPORT, demoReportPath } from "@/lib/demo-report";
import { buildLogsUrl, type GameVersionId } from "@/lib/game-versions";
import posthog from "posthog-js";

export default function ReportUrlForm({
  gameVersion = "forever",
}: {
  /** Which game's link to show as the example. Any game's link works. */
  gameVersion?: GameVersionId;
}) {
  const inputId = useId();
  const errorId = useId();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const parsed = parseWCLUrl(url);
    if (!parsed) {
      setError(
        `That isn't a Warcraft Logs report link. It should look like ${buildLogsUrl(gameVersion, "ABC123")}`
      );
      posthog.capture("report_url_invalid", { url });
      return;
    }

    posthog.capture("report_submitted", {
      report_code: parsed.code,
      has_fight: !!parsed.fightId,
      has_source: !!parsed.sourceId,
    });

    setLoading(true);
    let path = `/analyze/${parsed.code}`;
    const params = new URLSearchParams();
    if (parsed.fightId) params.set("fight", String(parsed.fightId));
    if (parsed.sourceId) params.set("source", String(parsed.sourceId));
    if (params.toString()) path += `?${params.toString()}`;

    router.push(path);
  };

  const handleDemo = () => {
    posthog.capture("demo_report_clicked", { report_code: DEMO_REPORT.code });
    setLoading(true);
    router.push(demoReportPath());
  };

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-4">
      <label htmlFor={inputId} className="sr-only">
        Warcraft Logs report URL
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id={inputId}
          type="text"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Paste Warcraft Logs report URL..."
          className="h-12 sm:flex-1 bg-surface-1 text-base focus-visible:glow-border-gold"
          disabled={loading}
        />
        <ShimmerButton
          type="submit"
          disabled={loading || !url.trim()}
          shimmerColor="var(--gold-from)"
          shimmerSize="0.05em"
          background="linear-gradient(135deg, oklch(0.82 0.16 85), oklch(0.72 0.14 60))"
          borderRadius="8px"
          className="h-12 px-8 text-base font-semibold disabled:opacity-50 disabled:pointer-events-none"
        >
          {loading ? "Loading..." : "Analyze"}
        </ShimmerButton>
      </div>
      {error && (
        <Alert variant="destructive" id={errorId}>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <p className="text-caption">
        Don&apos;t have a log handy?{" "}
        <button
          type="button"
          onClick={handleDemo}
          disabled={loading}
          className="font-medium text-gold-from hover:underline disabled:opacity-50 disabled:pointer-events-none"
        >
          See a live TBC example &rarr;
        </button>
      </p>
      <p className="text-caption">
        Works with WoW Forever, Classic, TBC, Wrath, Cataclysm and Mists reports.
        Example:{" "}
        <code className="inline-block max-w-full rounded bg-surface-2 px-1.5 py-0.5 text-xs break-all">
          {buildLogsUrl(gameVersion, "ABC123", 5, 12)}
        </code>
      </p>
    </form>
  );
}
