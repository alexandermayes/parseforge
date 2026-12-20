"use client";

import type { MouseEvent, ReactNode } from "react";
import { CircleAlert, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeReportError } from "@/lib/api-error";
import DiscordCta from "./DiscordCta";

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
  const handleRetry = (e: MouseEvent<HTMLButtonElement>) => {
    if (retrying) return;
    // On a report tab this message goes away while it loads, so the keyboard's
    // place moves to the panel the result will appear in.
    e.currentTarget.closest<HTMLElement>('[role="tabpanel"]')?.focus({ preventScroll: true });
    onRetry();
  };
  const retry = (
    <Button variant={action === "retry" ? "default" : "outline"} onClick={handleRetry} aria-disabled={retrying || undefined}>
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
      <DiscordCta placement="error" />
    </div>
  );
}
