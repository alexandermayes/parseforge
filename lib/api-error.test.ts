import { describe, it, expect, vi, afterEach } from "vitest";
import { ApiError, fetchJson, describeReportError, isArchived, isRaiderAbsent } from "./api-error";
import { errorResponse } from "./api-utils";
import { WCLError, type WCLErrorKind } from "./wcl-client";

afterEach(() => vi.unstubAllGlobals());

const respondWith = (response: Response) => vi.stubGlobal("fetch", vi.fn(async () => response));

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

/** What a visitor is told when the report route answers with this failure. */
async function describeRouteError(kind: WCLErrorKind) {
  vi.spyOn(console, "error").mockImplementation(() => {});
  respondWith(errorResponse(new WCLError(kind), "test"));
  return describeReportError(await failure(fetchJson("/api/report/x")));
}

describe("errorResponse", () => {
  it("says so when the one turned away is a crawler, and only then", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { inLane } = await import("./quota");
    const body = (lane: "crawler" | "visitor", kind: WCLErrorKind) =>
      inLane(lane, () => errorResponse(new WCLError(kind), "test")).json() as Promise<object>;

    expect(await body("crawler", "rate_limited")).toMatchObject({ kind: "rate_limited", crawler: true });
    expect(await body("visitor", "rate_limited")).not.toHaveProperty("crawler");
    expect(await body("crawler", "private")).not.toHaveProperty("crawler");
  });
});

describe("fetchJson", () => {
  it("keeps the status, kind, message and retry delay the API sent", async () => {
    respondWith(
      Response.json({ error: "Slow down", kind: "rate_limited" }, { status: 429, headers: { "Retry-After": "42" } }),
    );
    expect(await failure(fetchJson("/x"))).toMatchObject({
      message: "Slow down",
      status: 429,
      kind: "rate_limited",
      retryAfter: 42,
    });
  });

  it("keeps whether a supporter would have got through", async () => {
    const answer = (extra: object) => Response.json({ kind: "rate_limited", ...extra }, { status: 429 });
    respondWith(answer({ supportersPass: true }));
    expect((await failure(fetchJson("/x"))).supportersPass).toBe(true);
    respondWith(answer({}));
    expect((await failure(fetchJson("/x"))).supportersPass).toBe(false);
  });

  it("keeps whether it was turned away as a crawler", async () => {
    const answer = (extra: object) => Response.json({ kind: "rate_limited", ...extra }, { status: 429 });
    respondWith(answer({ crawler: true }));
    expect((await failure(fetchJson("/x"))).crawler).toBe(true);
    respondWith(answer({}));
    expect((await failure(fetchJson("/x"))).crawler).toBe(false);
  });

  it("recognises our own limiter, which sends a 429 without a kind", async () => {
    respondWith(Response.json({ error: "Too many requests" }, { status: 429 }));
    expect(await failure(fetchJson("/x"))).toMatchObject({ kind: "rate_limited", retryAfter: null });
  });

  it("survives an error page that is not JSON", async () => {
    respondWith(new Response("<html>Bad gateway</html>", { status: 502 }));
    expect(await failure(fetchJson("/x"))).toMatchObject({ status: 502, kind: "unknown" });
  });

  it("calls a request that never reached the server offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    expect(await failure(fetchJson("/x"))).toMatchObject({ kind: "offline", status: 0 });
  });

  it("lets an aborted request stay an abort", async () => {
    const abort = new DOMException("aborted", "AbortError");
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(abort)));
    await expect(fetchJson("/x")).rejects.toBe(abort);
  });
});

describe("isRaiderAbsent", () => {
  it("tells a raider who sat out from a log that is gone", () => {
    expect(isRaiderAbsent(new ApiError("Player not found in fight", { status: 404, kind: "unknown" }))).toBe(true);
    expect(isRaiderAbsent(new ApiError("x", { status: 404, kind: "not_found" }))).toBe(false);
    expect(isRaiderAbsent(new ApiError("x", { status: 502, kind: "upstream" }))).toBe(false);
    expect(isRaiderAbsent(null)).toBe(false);
  });
});

describe("isArchived", () => {
  it("tells an archived log from a private one", () => {
    expect(isArchived(new ApiError("x", { status: 410, kind: "archived" }))).toBe(true);
    expect(isArchived(new ApiError("x", { status: 403, kind: "private" }))).toBe(false);
    expect(isArchived(null)).toBe(false);
  });
});

describe("describeReportError", () => {
  it("only brings up log visibility when the log is private", async () => {
    expect((await describeRouteError("private")).body).toMatch(/Public or Unlisted/);
    for (const kind of ["archived", "rate_limited", "timeout", "upstream", "not_found"] as const) {
      const { title, body } = await describeRouteError(kind);
      expect(`${title} ${body}`).not.toMatch(/private|public|unlisted|visibility/i);
    }
  });

  it("offers the one next step that can work", async () => {
    expect((await describeRouteError("rate_limited")).action).toBe("retry");
    expect((await describeRouteError("timeout")).action).toBe("retry");
    expect((await describeRouteError("upstream")).action).toBe("retry");
    expect((await describeRouteError("not_found")).action).toBe("edit");
    expect((await describeRouteError("private")).action).toBe("open-log");
    expect((await describeRouteError("archived")).action).toBe("edit");
  });

  it("gives a wait only when the server sent one", () => {
    const limited = (retryAfter: number | null) =>
      describeReportError(new ApiError("x", { status: 429, kind: "rate_limited", retryAfter })).body;
    expect(limited(42)).toMatch(/42 seconds/);
    expect(limited(1)).toMatch(/1 second\b/);
    expect(limited(900)).toMatch(/15 minutes/);
    expect(limited(null)).not.toMatch(/\d/);
  });

  it("handles an error that is not from the API", () => {
    expect(describeReportError(new Error("boom"))).toMatchObject({ action: "retry" });
  });
});
