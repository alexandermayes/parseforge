// api.ts unit tests (plan 05.1-06 Task 2): bot-lane header gating, the
// generic-message/timeout error contracts, and the no-leak guarantee on
// BOT_INTERNAL_API_KEY — never in a thrown message or describeApiError
// output (T-05.1-33).

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fetchReportMeta, describeApiError, type FetchLike } from "./api.js";

const ENV_KEYS = ["BOT_INTERNAL_API_KEY", "PARSEFORGE_API_URL"] as const;
const saved: Partial<Record<string, string>> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) saved[key] = process.env[key];
  delete process.env.BOT_INTERNAL_API_KEY;
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

const CALLER = { id: "999999999999999999", supporter: false };
const TEST_KEY = "s3cr3t-bot-internal-key-should-never-leak";

describe("api.ts — bot-lane headers", () => {
  it("sends x-parseforge-bot-key and x-discord-user-id when BOT_INTERNAL_API_KEY is set", async () => {
    process.env.BOT_INTERNAL_API_KEY = TEST_KEY;
    let capturedHeaders: Record<string, string> | undefined;
    const fetchImpl: FetchLike = (async (_url: unknown, init?: RequestInit) => {
      capturedHeaders = init?.headers as Record<string, string>;
      return new Response(
        JSON.stringify({ title: "x", owner: "y", zone: "z", fights: [], players: [] }),
        { status: 200 },
      );
    }) as unknown as FetchLike;

    await fetchReportMeta("ABC1234567", CALLER, fetchImpl);

    expect(capturedHeaders?.["x-parseforge-bot-key"]).toBe(TEST_KEY);
    expect(capturedHeaders?.["x-discord-user-id"]).toBe("999999999999999999");
    expect(capturedHeaders?.["x-parseforge-supporter"]).toBeUndefined();

    await fetchReportMeta("ABC1234567", { ...CALLER, supporter: true }, fetchImpl);
    expect(capturedHeaders?.["x-parseforge-supporter"]).toBe("1");
  });

  it("sends neither header when BOT_INTERNAL_API_KEY is unset", async () => {
    let capturedHeaders: Record<string, string> | undefined;
    const fetchImpl: FetchLike = (async (_url: unknown, init?: RequestInit) => {
      capturedHeaders = init?.headers as Record<string, string>;
      return new Response(
        JSON.stringify({ title: "x", owner: "y", zone: "z", fights: [], players: [] }),
        { status: 200 },
      );
    }) as unknown as FetchLike;

    await fetchReportMeta("ABC1234567", CALLER, fetchImpl);

    expect(capturedHeaders?.["x-parseforge-bot-key"]).toBeUndefined();
    expect(capturedHeaders?.["x-discord-user-id"]).toBeUndefined();
  });
});

describe("api.ts — error contracts", () => {
  it("surfaces the generic message for a 500 with an HTML body", async () => {
    const fetchImpl: FetchLike = (async () =>
      new Response("<html>Internal Server Error</html>", {
        status: 500,
        headers: { "Content-Type": "text/html" },
      })) as unknown as FetchLike;

    await expect(
      fetchReportMeta("ABC1234567", CALLER, fetchImpl),
    ).rejects.toMatchObject({
      status: 500,
      message: "Something went wrong. Please try again.",
    });
  });

  it("surfaces the 504 message on a timeout / network failure", async () => {
    const fetchImpl: FetchLike = (async () => {
      throw new DOMException("The operation was aborted", "TimeoutError");
    }) as unknown as FetchLike;

    await expect(
      fetchReportMeta("ABC1234567", CALLER, fetchImpl),
    ).rejects.toMatchObject({
      status: 504,
      message: "ParseForge took too long to answer — try again in a minute.",
    });
  });

  it("never includes the key value in a thrown message or describeApiError output", async () => {
    process.env.BOT_INTERNAL_API_KEY = TEST_KEY;
    const fetchImpl: FetchLike = (async () =>
      new Response(JSON.stringify({ error: "nope" }), { status: 403 })) as unknown as FetchLike;

    try {
      await fetchReportMeta("ABC1234567", CALLER, fetchImpl);
      throw new Error("expected fetchReportMeta to reject");
    } catch (err) {
      expect(String((err as Error).message)).not.toContain(TEST_KEY);
      expect(describeApiError(err)).not.toContain(TEST_KEY);
    }
  });
});
