"use client";

import type { ReactNode } from "react";
import { CircleAlert, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeReportError } from "@/lib/api-error";

/**
 * What went wrong and the one thing to do about it. `children` is for what
 * else may help, such as the link field on a report that didn't load.
 */
export default function LoadError({
  error,
  onRetry,
  retrying = false,
  logUrl,
  children,
}: {
  error: unknown;
  onRetry: () => void;
  retrying?: boolean;
  /** The log on Warcraft Logs, where a private one is opened up. */
  logUrl?: string;
  children?: ReactNode;
}) {
  const { title, body, action } = describeReportError(error);
  const retry = (
    <Button variant={action === "retry" ? "default" : "outline"} onClick={onRetry} disabled={retrying}>
      <RefreshCw aria-hidden className={retrying ? "animate-spin" : undefined} />
      {retrying ? "Trying again…" : "Try again"}
    </Button>
  );

  return (
    <div className="surface-card max-w-2xl space-y-5 p-4 sm:p-5">
      <div role="alert" className="flex gap-3">
        <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-status-bad" />
        <div className="space-y-1">
          <h2 className="text-heading">{title}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
        </div>
      </div>
      {action !== "edit" && (
        <div className="flex flex-wrap gap-2">
          {action === "open-log" && logUrl && (
            <Button asChild>
              <a href={logUrl} target="_blank" rel="noopener noreferrer">
                Open it on Warcraft Logs
                <ExternalLink aria-hidden />
              </a>
            </Button>
          )}
          {retry}
        </div>
      )}
      {children}
    </div>
  );
}
