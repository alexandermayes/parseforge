import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PostHog } from "posthog-js";

// The queue lives for as long as the page does, so each test gets its own.
let analytics: typeof import("./analytics");

beforeEach(async () => {
  vi.resetModules();
  analytics = await import("./analytics");
});

function fakeClient() {
  const capture = vi.fn();
  const captureException = vi.fn();
  return { client: { capture, captureException } as unknown as PostHog, capture, captureException };
}

const names = (capture: ReturnType<typeof vi.fn>) => capture.mock.calls.map(([event]) => event);

describe("analytics", () => {
  it("holds events until PostHog is connected, then sends them in order", () => {
    const { client, capture } = fakeClient();
    analytics.default.capture("share_landing", { ref: "parse" });
    analytics.default.capture("raid_overview_complete");
    expect(capture).not.toHaveBeenCalled();

    analytics.connectAnalytics(client);
    analytics.default.capture("tab_switched", { tab: "cla" });

    expect(names(capture)).toEqual(["share_landing", "raid_overview_complete", "tab_switched"]);
    expect(capture.mock.calls[0]).toEqual(["share_landing", { ref: "parse" }]);
  });

  it("never sends what happened before a visitor who must be asked had chosen", () => {
    const { client, capture } = fakeClient();
    analytics.default.capture("report_submitted");
    analytics.discardWaitingEvents();
    analytics.default.capture("raid_overview_complete");

    analytics.connectAnalytics(client);
    analytics.default.capture("tab_switched");

    expect(names(capture)).toEqual(["tab_switched"]);
  });

  it("sends each waiting event once, however often a page view connects it", () => {
    const { client, capture } = fakeClient();
    analytics.default.capture("guild_viewed");
    analytics.connectAnalytics(client);
    analytics.connectAnalytics(client);
    expect(names(capture)).toEqual(["guild_viewed"]);
  });

  it("holds an error the same way", () => {
    const { client, captureException } = fakeClient();
    const error = new Error("render failed");
    analytics.default.captureException(error);
    analytics.connectAnalytics(client);
    expect(captureException).toHaveBeenCalledWith(error, undefined);
  });
});
