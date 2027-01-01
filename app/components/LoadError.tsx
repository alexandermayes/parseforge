"use client";

import type { MouseEvent, ReactNode } from "react";
import Link from "next/link";
import { CircleAlert, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError, describeReportError, type LoadErrorCopy } from "@/lib/api-error";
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
  copy,
  children,
}: {
  error: unknown;
  onRetry: () => void;
  retrying?: boolean;
  /** The log on Warcraft Logs, where a private one is opened up. */
  logUrl?: string;
  /** The words, for something that isn't a report, such as a guild. */
  copy?: LoadErrorCopy;
  children?: ReactNode;
}) {
  // A crawler is answered from what is saved or not at all. Telling it to wait
  // would only put this message in a search result where the page should be.
  if (error instanceof ApiError && error.crawler) return null;

  const { title, body, action } = copy ?? describeReportError(error);
  const handleRetry = (e: MouseEvent<HTMLButtonElement>) => {
    if (retrying) return;
    // On a report tab this message goes away while it loads, so the keyboard's
    // place moves to the panel the result will appear in.
    e.currentTarget.closest<HTMLElement>('[role="tabpanel"]')?.focus({ preventScroll: true });
    onRetry();
  };
  const retry = (
    <Button
      variant={action === "retry" ? "default" : "outline"}
      onClick={handleRetry}
      aria-disabled={retrying || undefined}
    >
      <RefreshCw aria-hidden className={retrying ? "animate-spin" : undefined} />
      {retrying ? "Trying again…" : "Try again"}
    </Button>
  );

  return (
    <div className="panel max-w-2xl space-y-5">
      <div role="alert" className="flex gap-3">
        <CircleAlert aria-hidden className="mt-1 size-6 shrink-0 text-status-bad" />
        <div className="space-y-1">
          <h2 className="text-heading-lg">{title}</h2>
          <p className="text-muted-foreground">{body}</p>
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
      {error instanceof ApiError && error.supportersPass && (
        <p className="text-sm text-muted-foreground">
          Supporters still have lookups left this hour.{" "}
          <Link href="/support" className="link inline-flex min-h-11 items-center">
            See what they get
          </Link>
          .
        </p>
      )}
      <DiscordCta placement="error" />
    </div>
  );
}
