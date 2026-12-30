"use client";

import { useEffect } from "react";
import Link from "next/link";
import posthog from "@/lib/analytics";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    posthog.captureException(error);
  }, [error]);

  return (
    <main className="mx-auto max-w-2xl space-y-6 py-12 sm:py-20">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          Something went wrong
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Trying again usually fixes it.
        </p>
      </div>
      <div className="flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" asChild>
          <Link href="/">Go to the home page</Link>
        </Button>
      </div>
    </main>
  );
}
