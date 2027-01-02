import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const REQUEST = new Request("http://localhost/api/analyze");

const QUOTA_ERROR = JSON.stringify({
  error: "ERR max requests limit exceeded. Limit: 500000, Usage: 500000.",
});

const fetchMock = vi.fn<typeof fetch>();

/** Redis credentials are read when the module loads, so load it after setting them. */
async function load({ redis }: { redis: boolean }) {
  vi.resetModules();
  vi.stubEnv("KV_REST_API_URL", redis ? "https://redis.test" : "");
  vi.stubEnv("KV_REST_API_TOKEN", redis ? "test-token" : "");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  return { ...(await import("./kv-cache")), ...(await import("./api-utils")) };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

describe("cacheLock", () => {
  it("tells a lock someone else holds apart from a Redis that cannot answer", async () => {
    const { cacheLock } = await load({ redis: true });

    fetchMock.mockResolvedValueOnce(Response.json({ result: "OK" }));
    expect(await cacheLock("k")).toBe("acquired");

    fetchMock.mockResolvedValueOnce(Response.json({ result: null }));
    expect(await cacheLock("k")).toBe("held");

    fetchMock.mockResolvedValueOnce(new Response(QUOTA_ERROR, { status: 400 }));
    expect(await cacheLock("k")).toBe("unavailable");

    fetchMock.mockRejectedValueOnce(new Error("network down"));
    expect(await cacheLock("k")).toBe("unavailable");
  });

  it("is unavailable without Redis, and never calls out", async () => {
    const { cacheLock } = await load({ redis: false });
    expect(await cacheLock("k")).toBe("unavailable");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("logs the reason Redis gives, not just the status", async () => {
    const { cacheLock } = await load({ redis: true });
    fetchMock.mockResolvedValueOnce(new Response(QUOTA_ERROR, { status: 400 }));
    await cacheLock("k");
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("max requests limit exceeded"));
  });
});

describe("getRecentReports", () => {
  it("tells no reports apart from a Redis that cannot answer", async () => {
    const { getRecentReports } = await load({ redis: true });

    fetchMock.mockResolvedValueOnce(Response.json({ result: ["abc", "200", "def", "100"] }));
    expect(await getRecentReports(5)).toEqual([
      { code: "abc", ts: 200 },
      { code: "def", ts: 100 },
    ]);

    fetchMock.mockResolvedValueOnce(Response.json({ result: [] }));
    expect(await getRecentReports(5)).toEqual([]);

    fetchMock.mockResolvedValueOnce(new Response(QUOTA_ERROR, { status: 400 }));
    expect(await getRecentReports(5)).toBeNull();

    fetchMock.mockRejectedValueOnce(new Error("network down"));
    expect(await getRecentReports(5)).toBeNull();
  });

  it("has no reports to offer without Redis, which is not a failure", async () => {
    const { getRecentReports } = await load({ redis: false });
    expect(await getRecentReports(5)).toEqual([]);
  });
});

describe("forgetRecentReport", () => {
  it("takes one report off the list, and never throws", async () => {
    const { forgetRecentReport } = await load({ redis: true });

    fetchMock.mockResolvedValueOnce(Response.json({ result: 1 }));
    await forgetRecentReport("abc");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual(["ZREM", "pf:recent_reports", "abc"]);

    fetchMock.mockRejectedValueOnce(new Error("network down"));
    await expect(forgetRecentReport("abc")).resolves.toBeUndefined();
  });
});

describe("Redis commands", () => {
  it("are never cached, since locks and the Discord marker need the live answer", async () => {
    const { cacheGet, cacheLock, markAnnouncedOnce } = await load({ redis: true });
    fetchMock.mockImplementation(async () => Response.json({ result: null }));
    await Promise.all([cacheGet("k"), cacheLock("k"), markAnnouncedOnce("abc")]);
    expect(fetchMock.mock.calls.map(([, init]) => init?.cache)).toEqual(["no-store", "no-store", "no-store"]);
  });
});

describe("cachedApiHandler", () => {
  it("answers at once when Redis is over its quota, instead of waiting for a cache that cannot fill", async () => {
    const { cachedApiHandler } = await load({ redis: true });
    fetchMock.mockImplementation(async () => new Response(QUOTA_ERROR, { status: 400 }));
    const handler = vi.fn(async () => ({ ok: true }));

    const started = Date.now();
    const response = await cachedApiHandler(REQUEST, "analyze-x", handler);

    expect(await response.json()).toEqual({ ok: true });
    expect(handler).toHaveBeenCalledOnce();
    // Fake timers: any sleep would have hung here or moved the clock.
    expect(Date.now() - started).toBe(0);
  });

  it("waits for the result when another request is already computing it", async () => {
    const { cachedApiHandler } = await load({ redis: true });
    let gets = 0;
    fetchMock.mockImplementation(async (_url, init) => {
      const [command] = JSON.parse(String(init?.body)) as string[];
      if (command === "GET") {
        gets += 1;
        return Response.json({ result: gets < 3 ? null : JSON.stringify({ from: "holder" }) });
      }
      return Response.json({ result: null }); // SET NX: somebody holds the lock
    });
    const handler = vi.fn(async () => ({ from: "self" }));

    const pending = cachedApiHandler(REQUEST, "analyze-x", handler);
    await vi.advanceTimersByTimeAsync(2_000);

    expect(await (await pending).json()).toEqual({ from: "holder" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("passes on how long to wait when the hour's quota is spent, and doesn't save the refusal", async () => {
    const { cachedApiHandler } = await load({ redis: false });
    const { WCLError } = await import("./wcl-client");

    const spent = await cachedApiHandler(REQUEST, "analyze-b", async () => {
      throw new WCLError("rate_limited", "spent", 900);
    });
    expect(spent.status).toBe(429);
    expect(spent.headers.get("Retry-After")).toBe("900");

    const ok = await cachedApiHandler(REQUEST, "analyze-b", async () => ({ ok: true }));
    expect(ok.status).toBe(200);
  });
});

describe("cacheAdd", () => {
  it("adds to a counter every server shares, and says when there is no such count", async () => {
    const { cacheAdd } = await load({ redis: true });

    fetchMock.mockResolvedValueOnce(Response.json({ result: 42 }));
    expect(await cacheAdd("wcl:caller:1:a", 10, 3_600_000)).toBe(42);
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(String(init?.body))).toEqual([
      "EVAL",
      expect.stringMatching(/INCRBY.*EXPIRE/),
      1,
      "wcl:caller:1:a",
      10,
      3600,
    ]);

    fetchMock.mockResolvedValueOnce(new Response(QUOTA_ERROR, { status: 400 }));
    expect(await cacheAdd("wcl:caller:1:a", 10, 3_600_000)).toBeNull();

    const { cacheAdd: withoutRedis } = await load({ redis: false });
    expect(await withoutRedis("wcl:caller:1:a", 10, 3_600_000)).toBeNull();
  });
});
