import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/analytics", () => ({ default: { capture: vi.fn() } }));

import { ApiError } from "@/lib/api-error";
import LoadError from "./LoadError";

const refused = (crawler: boolean) =>
  new ApiError("Slow down", { status: 429, kind: "rate_limited", retryAfter: 600, crawler });
const shown = (error: unknown) => renderToStaticMarkup(createElement(LoadError, { error, onRetry: () => {} }));

describe("LoadError", () => {
  it("tells a person how long to wait", () => {
    const html = shown(refused(false));
    expect(html).toContain("Too many requests right now");
    expect(html).toContain("Wait 10 minutes, then try again.");
  });

  // A crawler is never let in by waiting, and what it reads can end up as the
  // page's text in a search result.
  it("shows a crawler nothing where it was turned away", () => {
    expect(shown(refused(true))).toBe("");
  });
});
