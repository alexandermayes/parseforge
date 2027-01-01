"use client";

import { useLinkStatus } from "next/link";

/**
 * Goes inside a `Link`. While the page behind it is on its way, molten metal runs
 * along the foot of the header: see `.forge-line`. A form does the same by
 * putting `data-route-pending` on itself.
 */
export default function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <span hidden data-route-pending /> : null;
}
