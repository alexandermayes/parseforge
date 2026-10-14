// D-11: a closed issue's outcome decides the thread-title prefix, exactly one
// prefix is ever applied, and Discord's 100-char thread-name cap holds.

import { describe, expect, it } from "vitest";
import { applyTitlePrefix, resolveTitlePrefix } from "./closures.js";
import type { RecentIssue } from "./util/github.js";

function issue(labels: string[], state_reason: string | null): RecentIssue {
  return {
    number: 7,
    html_url: "https://github.com/alexandermayes/parseforge/issues/7",
    state: "closed",
    state_reason,
    labels,
  } as unknown as RecentIssue;
}

describe("closure outcome to thread prefix (D-11)", () => {
  it("maps a completed bug to (FIXED), a completed feature to (SHIPPED)", () => {
    expect(resolveTitlePrefix(issue(["bug"], "completed"))).toBe("(FIXED) ");
    expect(resolveTitlePrefix(issue(["enhancement"], "completed"))).toBe("(SHIPPED) ");
  });

  it("maps a not-planned bug to (CLOSED) and a not-planned feature to (NOT PLANNED)", () => {
    expect(resolveTitlePrefix(issue(["bug"], "not_planned"))).toBe("(CLOSED) ");
    expect(resolveTitlePrefix(issue(["enhancement"], "not_planned"))).toBe("(NOT PLANNED) ");
  });

  it("never stacks a second prefix on an already-tagged title", () => {
    const tagged = applyTitlePrefix("Healer tab broken", "(FIXED) ");
    expect(tagged).toBe("(FIXED) Healer tab broken");
    expect(applyTitlePrefix(tagged, "(CLOSED) ")).toBe(tagged);
    for (const p of ["(SHIPPED) ", "(NOT PLANNED) "]) {
      expect(applyTitlePrefix(`${p}x`, "(FIXED) ")).toBe(`${p}x`);
    }
  });

  it("caps the prefixed thread name at Discord's 100 characters", () => {
    const out = applyTitlePrefix("x".repeat(300), "(NOT PLANNED) ");
    expect(out.length).toBeLessThanOrEqual(100);
    expect(out.startsWith("(NOT PLANNED) ")).toBe(true);
  });
});
