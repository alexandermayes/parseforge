"use client";

import { useRef } from "react";
import { useServerInsertedHTML } from "next/navigation";
import { earlyRequestScript, type EarlyRequest } from "./early-request";

/**
 * Sends a request from the page's HTML, for the hook that is about to make it. Does
 * nothing on a page opened from another one: the JavaScript is already there. Null while
 * the hook wouldn't ask for anything.
 */
export function useEarlyRequest(request: EarlyRequest | null): void {
  const sent = useRef(false);
  useServerInsertedHTML(() => {
    // Runs every time Next sends a piece of the page.
    if (!request || sent.current) return null;
    sent.current = true;
    return <script dangerouslySetInnerHTML={{ __html: earlyRequestScript(request) }} />;
  });
}
